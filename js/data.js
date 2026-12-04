/* Gabinete de Decisões Ruins — dados de exemplo (100% fictícios).
   Tudo aqui é demonstração: membros, partidas e mazos inventados.
   Avatares e artes são SVG gerados localmente, então funcionam offline. */
(function () {
  'use strict';

  function svgUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function initials(name) {
    return name.split(/\s+/).filter(Boolean).slice(-2).map(function (p) { return p[0]; }).join('').toUpperCase();
  }

  /* Avatar de exemplo: substitui o avatar do Discord até existir vinculação. */
  function sampleAvatar(name, color) {
    var ini = initials(name);
    return svgUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' +
      '<rect width="96" height="96" fill="' + color + '"/>' +
      '<polygon points="48,6 56,30 82,22 66,44 90,58 62,60 66,88 48,68 30,88 34,60 6,58 30,44 14,22 40,30" fill="#010101" opacity=".28"/>' +
      '<text x="48" y="60" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="34" fill="#FEF3F2">' + ini + '</text>' +
      '</svg>'
    );
  }

  /* Arte provisória de comandante: usada nos exemplos e quando o Scryfall não responde. */
  function sampleArt(name, colorA, colorB) {
    var safe = String(name).replace(/[<>&"]/g, '');
    var short = safe.length > 26 ? safe.slice(0, 25) + '…' : safe;
    return svgUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 626 457">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + colorA + '"/><stop offset="1" stop-color="' + colorB + '"/></linearGradient></defs>' +
      '<rect width="626" height="457" fill="url(#g)"/>' +
      '<polygon points="313,40 350,160 470,110 395,215 520,270 380,280 400,420 313,320 226,420 246,280 106,270 231,215 156,110 276,160" fill="#010101" opacity=".55"/>' +
      '<ellipse cx="313" cy="70" rx="120" ry="18" fill="none" stroke="#FEF3F2" stroke-width="6" opacity=".8"/>' +
      '<rect x="0" y="372" width="626" height="85" fill="#010101" opacity=".72"/>' +
      '<text x="24" y="412" font-family="Arial Black,Arial,sans-serif" font-size="30" fill="#FEF3F2">' + short + '</text>' +
      '<text x="24" y="440" font-family="Arial,sans-serif" font-size="18" letter-spacing="3" fill="#DA0F36" font-weight="700">EXEMPLO · ARTE PROVISÓRIA</text>' +
      '</svg>'
    );
  }

  /* Comandantes de exemplo disponíveis offline no editor de mazos. */
  var OFFLINE_COMMANDERS = [
    { name: "Atraxa, Praetors' Voice", a: '#2f6f4f', b: '#3d5a99' },
    { name: 'Krenko, Mob Boss', a: '#DA0F36', b: '#6b1020' },
    { name: 'Talrand, Sky Summoner', a: '#3d5a99', b: '#1b2b52' },
    { name: 'Meren of Clan Nel Toth', a: '#2f6f4f', b: '#1c1c1c' },
    { name: 'Omnath, Locus of Mana', a: '#2f8f3f', b: '#14401c' },
    { name: 'Edgar Markov', a: '#7a1020', b: '#2a2a2a' },
    { name: 'Purphoros, God of the Forge', a: '#e0561a', b: '#7a1d10' },
    { name: 'Kenrith, the Returned King', a: '#c9a227', b: '#6b3d8f' },
    { name: 'The Ur-Dragon', a: '#a8641a', b: '#3d1d10' }
  ];

  function offlineCommander(name) {
    var found = OFFLINE_COMMANDERS.find(function (c) { return c.name === name; });
    var a = found ? found.a : '#4a4040';
    var b = found ? found.b : '#010101';
    return { name: name, image: sampleArt(name, a, b), source: 'exemplo' };
  }

  /* Banners: seleção local provisória de desenhos (CSS). */
  var BANNERS = [
    { id: 'estrela', label: 'Estrela de plantão', css: 'repeating-conic-gradient(from 8deg at 70% 120%, #010101 0 7deg, #DA0F36 7deg 18deg)' },
    { id: 'expediente', label: 'Expediente', css: 'repeating-linear-gradient(-55deg, #DA0F36 0 26px, #010101 26px 40px)' },
    { id: 'papelada', label: 'Papelada', css: 'linear-gradient(90deg, transparent 0 64px, rgba(218,15,54,.55) 64px 66px, transparent 66px), repeating-linear-gradient(0deg, #F3E7D0 0 22px, #c9b9a0 22px 23px), #F3E7D0' },
    { id: 'manila', label: 'Pasta manila', css: 'var(--grao-papel), radial-gradient(circle at 82% 40%, transparent 0 46px, rgba(110,60,30,.2) 47px 51px, transparent 53px), linear-gradient(180deg, #E6D2A3, #CDB27A)' },
    { id: 'jornal', label: 'Jornal velho', css: 'var(--grao-papel), repeating-linear-gradient(90deg, transparent 0 150px, rgba(1,1,1,.55) 150px 152px, transparent 152px 164px), repeating-linear-gradient(180deg, rgba(59,42,34,.32) 0 3px, transparent 3px 9px), radial-gradient(ellipse at 20% 30%, rgba(255,240,200,.6), transparent 60%), #DCC9A4' },
    { id: 'carimbo', label: 'Carimbo', css: 'radial-gradient(circle at 25% 60%, transparent 38px, #DA0F36 39px 44px, transparent 45px), radial-gradient(circle at 78% 30%, transparent 56px, #DA0F36 57px 61px, transparent 62px), #010101' },
    { id: 'floresta', label: 'Floresta', css: 'linear-gradient(160deg, #1d4a2a 0%, #2f8f3f 55%, #c9a227 100%)' },
    { id: 'madrugada', label: 'Madrugada no escritório', css: 'linear-gradient(200deg, #1b2b52 0%, #3d5a99 50%, #010101 100%)' }
  ];

  var BRACKETS = [
    { id: 1, label: 'Bracket 1 · Exibição' },
    { id: 2, label: 'Bracket 2 · Essencial' },
    { id: 3, label: 'Bracket 3 · Aprimorado' },
    { id: 4, label: 'Bracket 4 · Otimizado' },
    { id: 5, label: 'Bracket 5 · cEDH' },
    { id: 6, label: 'Kindred' }
  ];

  function deck(id, name, commanderName) {
    var c = offlineCommander(commanderName);
    return { id: id, name: name, commander: c.name, image: c.image, source: 'exemplo', moxfield: '' };
  }

  function seed() {
    var members = [
      { id: 'm1', name: 'Dona Carimba', handle: 'dona.carimba', color: '#DA0F36', banner: 'estrela', role: 'Chefe de Gabinete',
        decks: [deck('d1', 'Atraso Calculado', "Atraxa, Praetors' Voice"), deck('d2', 'Burocracia Goblin', 'Krenko, Mob Boss')] },
      { id: 'm2', name: 'Seu Protocolo', handle: 'protocolo', color: '#2f6f4f', banner: 'papelada', role: 'Arquivista',
        decks: [deck('d3', 'Formulário 27-B', 'Talrand, Sky Summoner'), deck('d4', 'Arquivo Morto', 'Meren of Clan Nel Toth')] },
      { id: 'm3', name: 'Ana Anexo', handle: 'ana.anexo', color: '#3d5a99', banner: 'carimbo', role: 'Estagiária eterna',
        decks: [deck('d5', 'Anexo Verde', 'Omnath, Locus of Mana')] },
      { id: 'm4', name: 'Beto Despacho', handle: 'despacho', color: '#a8641a', banner: 'expediente', role: 'Despachante',
        decks: [deck('d6', 'Despacho Urgente', 'Edgar Markov'), deck('d7', 'Carimbo Vermelho', 'Purphoros, God of the Forge')] },
      { id: 'm5', name: 'Lia Rubrica', handle: 'rubrica', color: '#6b3d8f', banner: 'floresta', role: 'Revisora',
        decks: [deck('d8', 'Assinatura Ilegível', 'Kenrith, the Returned King')] },
      { id: 'm6', name: 'Zé Triplicata', handle: 'triplicata', color: '#1f7a80', banner: 'madrugada', role: 'Copiador oficial',
        decks: [deck('d9', 'Três Vias', 'The Ur-Dragon')] }
    ];
    members.forEach(function (m) { m.avatar = sampleAvatar(m.name, m.color); });

    function seat(mid, deckId) {
      var m = members.find(function (x) { return x.id === mid; });
      var d = m.decks.find(function (x) { return x.id === deckId; });
      return { memberId: mid, commander: d.commander, image: d.image, deckId: d.id };
    }

    var matches = [
      { id: 'p1', number: 1, createdAt: '2026-11-28T21:40:00', bracket: 3, registeredBy: 'm2', sample: true,
        players: [seat('m1', 'd1'), seat('m2', 'd3'), seat('m3', 'd5'), seat('m4', 'd6')],
        winnerId: 'm1', confirmations: { m1: true, m2: true, m3: true, m4: true }, countedAt: '2026-11-29T10:02:00' },
      { id: 'p2', number: 2, createdAt: '2026-12-02T20:15:00', bracket: 2, registeredBy: 'm5', sample: true,
        players: [seat('m2', 'd4'), seat('m4', 'd7'), seat('m5', 'd8'), seat('m6', 'd9')],
        winnerId: 'm5', confirmations: { m5: true, m2: true }, countedAt: null }
    ];

    var extra = seedComunidade(new Date());
    var state = { version: 1, currentId: 'm1', nextNumber: 3, members: members, matches: matches,
      events: extra.events, posts: extra.posts, rooms: extra.rooms, ledger: extra.ledger };
    members.forEach(function (m) { state.ledger.unshift({ memberId: m.id, delta: 100, reason: 'abertura', ref: null, createdAt: '2026-11-20T12:00:00' }); });
    state.ledger.push({ memberId: 'm1', delta: 10, reason: 'vitoria', ref: 'p1', createdAt: '2026-11-29T10:02:00' });
    return state;
  }

  /* Agenda, recados, uma sala aberta e apostas de exemplo, com datas relativas a hoje. */
  function seedComunidade(now) {
    function at(days, h, min) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h, min || 0);
      return d.toISOString();
    }
    var events = [
      { id: 'e1', title: 'Noite de Commander no Convoke', description: 'Mesas de bracket 2 e 3. Tragam o café.', startsAt: at(2, 20, 30), createdBy: 'm1', createdAt: at(-1, 15) },
      { id: 'e2', title: 'Torneio relâmpago Kindred', description: 'Só tribais. Elfos serão olhados com desconfiança.', startsAt: at(9, 19), createdBy: 'm4', createdAt: at(-2, 11) },
      { id: 'e3', title: 'Revisão do regulamento interno', description: 'Leitura em três vias do que é uma decisão ruim.', startsAt: at(-3, 21), createdBy: 'm2', createdAt: at(-6, 9) }
    ];
    var posts = [
      { id: 'r1', authorId: 'm3', text: 'Alguém empresta um Sol Ring? Prometo devolver em três vias.', createdAt: at(0, 9, 12) },
      { id: 'r2', authorId: 'm5', text: 'Faltam duas assinaturas no expediente nº 0002. Sei quem são.', createdAt: at(-1, 22, 40) }
    ];
    var rooms = [
      { id: 's1', title: 'Mesa de sexta · bracket 3', link: 'https://convoke.games/', startsAt: at(1, 21),
        status: 'aberta', createdBy: 'm2', createdAt: at(0, 8), matchId: null, settledAt: null,
        players: ['m2', 'm3', 'm6'], bets: [{ memberId: 'm3', pickId: 'm2', amount: 15 }, { memberId: 'm6', pickId: 'm6', amount: 10 }] }
    ];
    var ledger = [
      { memberId: 'm3', delta: -15, reason: 'aposta', ref: 's1', createdAt: at(0, 8, 30) },
      { memberId: 'm6', delta: -10, reason: 'aposta', ref: 's1', createdAt: at(0, 8, 45) }
    ];
    return { events: events, posts: posts, rooms: rooms, ledger: ledger };
  }

  window.GabineteData = {
    seed: seed,
    seedComunidade: seedComunidade,
    BANNERS: BANNERS,
    BRACKETS: BRACKETS,
    OFFLINE_COMMANDERS: OFFLINE_COMMANDERS,
    offlineCommander: offlineCommander,
    sampleArt: sampleArt
  };
})();
