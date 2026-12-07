const el = id => document.getElementById(id);
const states = { active:'Actief', degraded:'Actief met waarschuwingen', unreachable:'Niet bereikbaar / heartbeat verouderd', stopped:'Gestopt of bezig met stoppen', starting:'Bezig met starten', idle:'Proces actief, nog geen machine-uitlezingen', 'not-started':'Nog niet gestart', unavailable:'Status niet leesbaar', unknown:'Onbekende status' };
const machineStates = { successful:'Geslaagd', partial:'Gedeeltelijk', failed:'Mislukt', unknown:'Onbekend' };
const date = value => value ? new Date(value).toLocaleString('nl-NL') : '-';
let busy = false;
function cell(row, value) { const td = document.createElement('td'); td.textContent = value; row.append(td); }
async function refresh() {
 if (busy) return; busy = true; el('refresh').disabled = true;
 try {
  const response = await fetch('/api/status', { cache:'no-store', signal:AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error('status');
  const data = await response.json();
  el('demo').hidden = !data.demo;
  el('connection').textContent = states[data.state] || states.unknown;
  el('connection').dataset.state = data.state;
  el('summary').textContent = data.message || (data.stale ? 'Onderstaande gegevens zijn verouderd; dit is geen actuele machinestatus.' : 'Status ontvangen om ' + new Date().toLocaleTimeString('nl-NL') + '.');
  el('details').replaceChildren();
  const uptime = data.startedAt ? Math.max(0, Math.floor(((data.stale ? Date.parse(data.heartbeatAt) : Date.now()) - Date.parse(data.startedAt))/60000)) : null;
  for (const [name, value] of [
   ['Draaitijd' + (data.stale ? ' bij laatste heartbeat' : ''), Number.isFinite(uptime) ? uptime + ' minuten' : '-'],
   ['Laatste heartbeat', date(data.heartbeatAt)], ['Wachtende bundels', data.bufferedBundles ?? '-'],
   ['Oudste wachtende bundel', date(data.oldestBundleAt)], ['Laatste latest-opslag', date(data.lastLatestStoredAt)],
   ['Laatste historieopslag', date(data.lastHistoryStoredAt)]
  ]) { const block=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd'); dt.textContent=name;dd.textContent=value;block.append(dt,dd);el('details').append(block); }
  el('machines').replaceChildren();
  for (const machine of data.machines) {
   const row = document.createElement('tr');
   for (const value of [machine.id, machineStates[machine.state] || 'Onbekend', date(machine.lastSuccessfulReadAt), date(machine.lastMeasurementAt),
    machine.successful+' / '+machine.partial+' / '+machine.failed, machine.averageDurationMs+' ms',
    [machine.readWarning ? 'Uitleesprobleem; zie proceslogs.' : '', machine.storageWarning ? 'Opslag wacht op herstel.' : ''].filter(Boolean).join(' ') || '-']) cell(row,value);
   el('machines').append(row);
  }
  el('empty').hidden = data.machines.length > 0;
  el('machine-count').textContent = '(' + data.machines.length + (data.truncated ? ', selectie' : '') + ')';
 } catch {
  el('connection').textContent = 'Geen verbinding met de statusserver';
  el('connection').dataset.state = 'unreachable';
  el('summary').textContent = 'Eerder getoonde gegevens zijn niet meer actueel. Controleer of het proces draait.';
 } finally { busy = false; el('refresh').disabled = false; }
}
el('refresh').addEventListener('click', refresh);
refresh(); setInterval(refresh, 5000);

