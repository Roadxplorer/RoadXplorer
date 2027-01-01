/**
 * Eénmalige beveiligingsconfiguratie voor de Cloudflare-zone van RoadXplorer.
 *
 * Vereist in de omgeving:
 *   CLOUDFLARE_API_TOKEN  (Zone:Edit + SSL/TLS:Edit + DNS:Edit)
 *   CLOUDFLARE_ZONE_ID
 * Optioneel:
 *   CLOUDFLARE_ZONE_NAME  (standaard roadxplorer.com)
 *   RESEND_API_KEY        (om SPF/DKIM/MX-records van Resend automatisch over te nemen)
 *
 * DNSSEC moet daarna nog in het domeinregistrar-dashboard worden geactiveerd met
 * de DS-record die Cloudflare toont. Deze script zet TLS/HTTPS, headers-gerelateerde
 * zonediensten en de DNS-records (SPF, DMARC, DKIM via Resend, CAA) klaar.
 */
const token = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const zoneId = (process.env.CLOUDFLARE_ZONE_ID || '').trim();
const zoneName = (process.env.CLOUDFLARE_ZONE_NAME || 'roadxplorer.com').trim();
const resendKey = (process.env.RESEND_API_KEY || '').trim();

if (!token || !zoneId) {
  console.error('Zet CLOUDFLARE_API_TOKEN en CLOUDFLARE_ZONE_ID in de omgeving.');
  process.exit(1);
}

async function cf(path, method = 'GET', body) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(data.errors || data)}`);
  }
  return data.result;
}

async function zetSetting(setting, value) {
  await cf(`/zones/${zoneId}/settings/${setting}`, 'PATCH', { value });
  console.log(`Zone-instelling ${setting} = ${value}`);
}

async function main() {
  await zetSetting('min_tls_version', '1.2');
  await zetSetting('tls_1_3', 'on');
  await zetSetting('always_use_https', 'on');
  await zetSetting('automatic_https_rewrites', 'on');

  const bestaande = await cf(`/zones/${zoneId}/dns_records?per_page=200`);

  async function upsert(record) {
    const naam = record.name === '@' ? zoneName : `${record.name}.${zoneName}`;
    const match = bestaande.find((r) => r.type === record.type && r.name.toLowerCase() === naam.toLowerCase()
      && (record.type !== 'TXT' || String(r.content || '').includes(String(record.content || '').split(/\s+/)[0])));
    if (match) {
      await cf(`/zones/${zoneId}/dns_records/${match.id}`, 'PUT', { ...record, name: naam, ttl: 1 });
      console.log(`Bijgewerkt: ${record.type} ${naam}`);
    } else {
      const aangemaakt = await cf(`/zones/${zoneId}/dns_records`, 'POST', { ...record, name: naam, ttl: 1 });
      bestaande.push(aangemaakt);
      console.log(`Aangemaakt: ${record.type} ${naam}`);
    }
  }

  // SPF voor de root (voor scanners en eventuele root-mail).
  await upsert({ type: 'TXT', name: '@', content: 'v=spf1 include:_spf.resend.com ~all' });
  // DMARC: start met quarantine; monitor via rua.
  await upsert({ type: 'TXT', name: '_dmarc', content: 'v=DMARC1; p=quarantine; rua=mailto:info@roadxplorer.com; adkim=s; aspf=s' });
  // CAA: alleen Cloudflare-compatibele CA's voor issuer en wildcard.
  const caas = [
    { tag: 'issue', value: 'pki.goog' },
    { tag: 'issue', value: 'letsencrypt.org' },
    { tag: 'issuewild', value: 'pki.goog' },
    { tag: 'issuewild', value: 'letsencrypt.org' },
  ];
  for (const caa of caas) {
    const bestaat = bestaande.some((r) => r.type === 'CAA' && r.name === zoneName && r.data?.tag === caa.tag && r.data?.value === caa.value);
    if (bestaat) continue;
    const rec = await cf(`/zones/${zoneId}/dns_records`, 'POST', {
      type: 'CAA',
      name: zoneName,
      ttl: 1,
      data: { flags: 0, ...caa },
    });
    bestaande.push(rec);
    console.log(`Aangemaakt: CAA ${caa.tag} ${caa.value}`);
  }

  // Resend-records (DKIM/SPF/MX) automatisch overnemen indien API-key aanwezig.
  if (resendKey) {
    const domainsRes = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${resendKey}` } });
    const domainsData = await domainsRes.json().catch(() => ({}));
    const domains = Array.isArray(domainsData.data) ? domainsData.data : [];
    const relevant = domains.filter((d) => d.name === zoneName || d.name === `send.${zoneName}` || String(d.name || '').endsWith(`.${zoneName}`));
    for (const domein of relevant) {
      const detailRes = await fetch(`https://api.resend.com/domains/${domein.id}`, { headers: { Authorization: `Bearer ${resendKey}` } });
      const detail = await detailRes.json().catch(() => ({}));
      for (const rec of Array.isArray(detail.records) ? detail.records : []) {
        if (!rec?.type || !rec?.value) continue;
        const naam = String(rec.name || '@').includes(zoneName)
          ? String(rec.name).slice(0, -zoneName.length - 1) || '@'
          : String(rec.name || '@');
        const type = String(rec.type).toUpperCase();
        if (type === 'MX') await upsert({ type: 'MX', name: naam, content: rec.value, priority: Number(rec.priority) || 10 });
        else if (type === 'TXT') await upsert({ type: 'TXT', name: naam, content: rec.value });
        else if (type === 'CNAME') await upsert({ type: 'CNAME', name: naam, content: rec.value, proxied: false });
      }
    }
  } else {
    console.warn('RESEND_API_KEY ontbreekt: voeg de DKIM/SPF/MX-records uit Resend > Domains handmatig toe.');
  }

  console.log('\nDNSSEC: open Cloudflare > roadxplorer.com > DNS > Settings > Enable DNSSEC en activeer de getoonde DS-record bij je domeinregistrar.');
  console.log('Controleer daarna met: dig +short TXT roadxplorer.com, dig +short TXT _dmarc.roadxplorer.com, dig +short CAA roadxplorer.com.');
}

main().catch((fout) => {
  console.error(fout.message);
  process.exit(1);
});
