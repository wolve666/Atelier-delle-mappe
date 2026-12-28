/* Stanza relay: strada di riserva per la stanza di gioco (js/stanza.js di Atelier, Pergamena e Grimorio).
   Quando il collegamento diretto tra i telefoni non parte (reti Wi-Fi che lo bloccano), i messaggi passano da qui.
   Una stanza = un Durable Object (per codice di 4 lettere). Protocollo WebSocket su /stanza/<CODICE>:
     ?ruolo=host&chiave=…   chi apre la stanza (uno solo; con la stessa chiave riprende il posto dopo un ricaricamento)
     ?ruolo=ospite&id=…     un telefono o l'Atelier
   ospite → {m}  ·  host → {a:id, m} | {chiudi:id}  ·  verso host {da:id, m} | {esce:id}  ·  verso ospite {m} | {assente:true}
   Non salva niente della partita: passa solo i messaggi. */
export class Stanza {
  constructor(state) { this.state = state; }
  async fetch(req) {
    const u = new URL(req.url), ruolo = u.searchParams.get('ruolo');
    const { 0: lato, 1: server } = new WebSocketPair();
    if (ruolo === 'host') {
      const chiave = (u.searchParams.get('chiave') || '').slice(0, 64);
      const host = this.state.getWebSockets('host');
      const sua = await this.state.storage.get('chiave');
      // un altro dispositivo non può prendere una stanza già aperta da qualcuno
      if (host.length && sua && sua !== chiave) { this.state.acceptWebSocket(server, ['rifiuto']); server.close(4003, 'stanza occupata'); return new Response(null, { status: 101, webSocket: lato }); }
      await this.state.storage.put('chiave', chiave);
      for (const w of host) try { w.close(4000, 'sostituito'); } catch (e) {}
      this.state.acceptWebSocket(server, ['host']);
    } else {
      const id = (u.searchParams.get('id') || '').replace(/[^a-z0-9]/gi, '').slice(0, 24) || Math.random().toString(36).slice(2, 10);
      this.state.acceptWebSocket(server, ['o:' + id]);
      if (!this.state.getWebSockets('host').length) { server.send(JSON.stringify({ assente: true })); server.close(4004, 'il master non ha aperto la stanza'); }
    }
    return new Response(null, { status: 101, webSocket: lato });
  }
  webSocketMessage(ws, testo) {
    if (typeof testo !== 'string' || testo.length > 1e6) return;
    const tag = this.state.getTags(ws)[0]; let x; try { x = JSON.parse(testo); } catch (e) { return; }
    if (tag === 'host') {
      if (x.a) for (const w of this.state.getWebSockets('o:' + x.a)) try { w.send(JSON.stringify({ m: x.m })); } catch (e) {}
      if (x.chiudi) for (const w of this.state.getWebSockets('o:' + x.chiudi)) try { w.close(1000, 'chiusa'); } catch (e) {}
    } else if (tag && tag.startsWith('o:')) {
      for (const w of this.state.getWebSockets('host')) try { w.send(JSON.stringify({ da: tag.slice(2), m: x.m })); } catch (e) {}
    }
  }
  webSocketClose(ws) { this.chiuso(ws); }
  webSocketError(ws) { this.chiuso(ws); }
  chiuso(ws) {
    const tag = this.state.getTags(ws)[0];
    if (tag && tag.startsWith('o:')) for (const w of this.state.getWebSockets('host')) try { w.send(JSON.stringify({ esce: tag.slice(2) })); } catch (e) {}
  }
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = u.pathname.match(/^\/stanza\/([A-Z]{4})$/);
    if (!m) return new Response('Stanza relay delle app Atelier, Pergamena e Grimorio: attivo.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Serve una WebSocket', { status: 426 });
    return env.STANZE.get(env.STANZE.idFromName(m[1])).fetch(req);
  }
};
