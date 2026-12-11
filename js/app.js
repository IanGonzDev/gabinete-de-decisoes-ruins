/* Gabinete de Decisões Ruins. The optional offline demo is only available locally. */
(function () {
  'use strict';

  var D = window.GabineteData;
  var backend = window.GabineteBackend;
  var demo = backend.demo;
  var STORE_KEY = 'gabinete.demo.v1';
  var storageOk = true;
  var app = document.getElementById('app');

  /* ---------- Estado e persistência ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version === 1 && Array.isArray(s.members) && Array.isArray(s.matches)) return upgrade(s);
      }
    } catch (e) { storageOk = false; }
    return D.seed();
  }
  /* Dados de demonstração antigos ganham agenda, recados, salas e o extrato de moedas. */
  function upgrade(s) {
    if (!Array.isArray(s.ledger)) {
      var extra = D.seedComunidade(new Date());
      var ids = s.members.map(function (m) { return m.id; });
      var known = function (id) { return ids.indexOf(id) !== -1; };
      s.events = Array.isArray(s.events) ? s.events : extra.events.filter(function (e) { return known(e.createdBy); });
      s.posts = Array.isArray(s.posts) ? s.posts : extra.posts.filter(function (p) { return known(p.authorId); });
      s.rooms = Array.isArray(s.rooms) ? s.rooms : [];
      s.ledger = s.members.map(function (m) { return { memberId: m.id, delta: 100, reason: 'abertura', ref: null, createdAt: '2026-11-20T12:00:00' }; });
      s.matches.forEach(function (m) {
        if (m.countedAt && known(m.winnerId)) s.ledger.push({ memberId: m.winnerId, delta: 10, reason: 'vitoria', ref: m.id, createdAt: m.countedAt });
      });
    }
    return s;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); storageOk = true; }
    catch (e) { storageOk = false; }
    renderStorageNote();
  }
  var state = demo ? load() : null;
  var gateMessage = 'Verificando o acesso…';
  var guestNotice = '';
  var authBusy = !demo;
  var writeBusy = false;
  var authGeneration = 0;
  var expiryTimer;

  var authMessages = {
    session_required: 'Entre com sua conta do Discord para acessar a comunidade.',
    login_required: 'Agenda, mesas, mazos e perfis são só para membros. Entre com sua conta do Discord para continuar.',
    not_configured: 'O login com Discord ainda não foi ativado para este site.',
    not_a_member: 'Sua conta precisa fazer parte do servidor do Gabinete.',
    membership_pending: 'Conclua a entrada no servidor do Gabinete e tente novamente.',
    membership_required: 'Confirme sua participação no servidor entrando pelo Discord.',
    oauth_cancelled: 'O login foi cancelado. Você pode tentar novamente.',
    invalid_session: 'A sessão expirou. Entre novamente.',
    discord_token_required: 'A autorização do Discord expirou. Entre novamente.'
  };

  function viewGate() {
    var actions = backend.configured
      ? '<button class="btn btn-primary" type="button" data-action="login"' +
        (authBusy ? ' disabled' : '') + '>Entrar com Discord</button>'
      : '';
    if (backend.local) {
      actions += backend.configured
        ? '<p><a href="?demo=1">Abrir demonstração local</a></p>'
        : '<a class="btn btn-primary" href="?demo=1">Abrir demonstração local</a>';
    }
    return '<section class="aviso-acesso portal-acesso"><img src="assets/burocrata-estrellado.png" alt="">' +
      '<h1 class="sec-titulo">Gabinete de Decisões Ruins</h1><p role="status">' +
      esc(backend.configured ? gateMessage : authMessages.not_configured) + '</p>' + actions +
      '<p><a href="#/">← Voltar para o início</a></p></section>';
  }

  /* Modo convidado: sem login, só a portada pública (artigos, redes e o convite para entrar).
     Agenda, mural, ranking, mesas, mazos e perfis exigem a conta do Discord. */
  function viewGuestHome() {
    var aviso = guestNotice ? '<p class="convite-aviso" role="status">' + esc(guestNotice) + '</p>' : '';
    var entrar = backend.configured
      ? '<button class="btn btn-primary" type="button" data-action="login"' + (authBusy ? ' disabled' : '') + '>' +
        (authBusy ? 'Verificando o acesso…' : 'Entrar com Discord') + '</button>'
      : '<p>' + esc(authMessages.not_configured) + '</p>';
    if (backend.local) entrar += '<p><a href="?demo=1">Abrir demonstração local</a></p>';
    return viewBoletim() +
      '<section class="hero">' +
        '<div class="hero-text">' +
          '<p class="kicker">Ofício circular nº 001 · Comunidade de Commander</p>' +
          '<h1 class="hero-title">Gabinete<br>de Decisões<br><span>Ruins</span></h1>' +
          '<p class="hero-lede">Toda jogada questionável merece protocolo, carimbo e três vias. Registre a mesa, colha as assinaturas e deixe o Gabinete homologar a vitória.</p>' +
          '<div class="hero-actions">' +
            '<a class="btn btn-primary" href="novidades-nauctis.html">Ler as novidades</a>' +
            (backend.configured ? '<button class="btn btn-ghost" type="button" data-action="login"' + (authBusy ? ' disabled' : '') + '>Entrar com Discord</button>' : '') +
          '</div>' +
        '</div>' +
        '<figure class="cartaz">' +
          '<div class="cartaz-bandeira" aria-hidden="true"><span class="listras"></span>' + EMBLEMA + '<span class="listras"></span></div>' +
          '<div class="cartaz-arte">' +
            '<img src="assets/burocrata-estrellado.png" alt="Ilustração do burocrata estrelado: figura de cabeça em forma de estrela, de terno e gravata vermelha, carimbando um papel com um X enquanto o café esfria." width="1254" height="1254">' +
            '<span class="stamp stamp-hero" aria-hidden="true">Indeferido</span>' +
          '</div>' +
          '<figcaption class="cartaz-rodape"><span class="cartaz-docs" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="cartaz-lema">“Assine em três vias.”</span></figcaption>' +
        '</figure>' +
      '</section>' +
      viewRedes() +
      '<section class="aviso-acesso rasgado-baixo convite" aria-labelledby="t-convite">' +
        '<h2 id="t-convite">Área dos membros</h2>' +
        '<p>Agenda, mural de recados, ranking, mesas de Commander, mazos e perfis ficam disponíveis para quem faz parte do servidor do Gabinete no Discord.</p>' +
        aviso + entrar +
      '</section>';
  }

  function showGate(error) {
    authGeneration += 1;
    authBusy = false;
    clearTimeout(expiryTimer);
    state = null;
    draft = null;
    closeEditor();
    gateMessage = authMessages[error?.message] || 'Não foi possível verificar o acesso agora. Tente novamente.';
    /* Sem sessão é o caso normal do convidado: a portada não mostra aviso nenhum. */
    guestNotice = error?.message === 'session_required' ? '' : gateMessage;
    document.title = 'Gabinete de Decisões Ruins';
    renderIdentity();
    renderStorageNote();
    render();
  }

  function useServerState(snapshot) {
    state = snapshot;
    ['events', 'posts', 'rooms', 'ledger'].forEach(function (k) { if (!Array.isArray(state[k])) state[k] = []; });
    state.members.forEach(function (m) {
      m.decks.forEach(function (d) {
        if (!d.image) d.image = D.offlineCommander(d.commander).image;
      });
    });
    renderIdentity();
    renderStorageNote();
    render();
    scheduleExpiry(Date.parse(state.expiresAt));
  }

  /* setTimeout estoura acima de ~24,8 dias (2^31 ms) e dispara na hora;
     por isso o alarme é dividido em etapas de no máximo 1 dia. */
  function scheduleExpiry(at) {
    clearTimeout(expiryTimer);
    var left = at - Date.now();
    if (!(left > 0)) { showGate(new Error('membership_required')); return; }
    expiryTimer = setTimeout(function () { scheduleExpiry(at); }, Math.min(left, 86400000));
  }

  async function refreshServer() {
    var generation = authGeneration;
    var snapshot = await backend.rpc('snapshot');
    if (generation !== authGeneration) return false;
    useServerState(snapshot);
    return true;
  }

  async function writeServer(name, args, after, formError) {
    if (!state || writeBusy) return;
    var generation = authGeneration;
    writeBusy = true;
    try {
      await backend.rpc(name, args);
      if (generation === authGeneration && await refreshServer()) after?.();
    } catch (error) {
      if (generation !== authGeneration) return;
      if (error.message === 'membership_required' || error.code === 'PGRST301') showGate(error);
      else if (formError?.isConnected) formError.textContent = ERRORS[error.message] || 'Não foi possível salvar a alteração. Confira os dados e tente novamente.';
      else toast(ERRORS[error.message] || 'Não foi possível salvar a alteração. Atualize a página e tente novamente.');
    } finally {
      writeBusy = false;
    }
  }

  /* ---------- Utilidades ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function member(id) { return state.members.find(function (m) { return m.id === id; }); }
  function me() { return member(state.currentId) || state.members[0]; }
  function pad(n) { return String(n).padStart(4, '0'); }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return iso; }
  }
  function bracketLabel(id) {
    var b = D.BRACKETS.find(function (x) { return x.id === Number(id); });
    return b ? b.label : 'Bracket ?';
  }
  function bannerCss(id) {
    var b = D.BANNERS.find(function (x) { return x.id === id; }) || D.BANNERS[0];
    return b.css;
  }
  /* Só aceitamos arte vinda do CDN do Scryfall ou gerada localmente. */
  function safeImage(src) {
    if (typeof src !== 'string') return '';
    if (src.indexOf('data:image/svg+xml') === 0) return src;
    if (/^https:\/\/cards\.scryfall\.io\//.test(src)) return src;
    return '';
  }

  /* Validação do link do Moxfield: HTTPS, domínio moxfield.com e caminho de um mazo. */
  function validateMoxfield(input) {
    var s = String(input || '').trim();
    if (!s) return demo ? { ok: true, url: '' } : { ok: false, msg: 'Cole o link do mazo em Moxfield.' };
    var u;
    try { u = new URL(s); } catch (e) { return { ok: false, msg: 'Isso não parece um endereço completo. Cole o link inteiro, começando com https://' }; }
    if (u.protocol !== 'https:') return { ok: false, msg: 'O link precisa usar HTTPS.' };
    if (u.username || u.password || u.port) return { ok: false, msg: 'Use o endereço padrão do Moxfield.' };
    if (u.hostname !== 'moxfield.com' && u.hostname !== 'www.moxfield.com') return { ok: false, msg: 'Só aceitamos links de moxfield.com.' };
    var m = u.pathname.match(/^\/decks\/([A-Za-z0-9_-]{4,64})\/?$/);
    if (!m) return { ok: false, msg: 'O link precisa abrir um mazo: https://moxfield.com/decks/…' };
    return { ok: true, url: 'https://moxfield.com/decks/' + m[1] };
  }

  /* ---------- Regras das partidas ---------- */
  function confirmedCount(match) {
    return match.players.filter(function (p) { return match.confirmations[p.memberId]; }).length;
  }
  function isCounted(match) { return !!match.countedAt; }
  function isCancelled(match) { return !!match.cancelledAt; }
  function isPending(match) { return !match.countedAt && !match.cancelledAt; }
  var CANCEL_WAIT_MS = 24 * 3600 * 1000;
  function cancelOpensAt(match) { return Date.parse(match.createdAt) + CANCEL_WAIT_MS; }

  /* Confirma uma única vez por participante. A vitória é contabilizada uma única vez,
     quando o último participante confirma (countedAt é gravado e nunca reescrito). */
  function confirmMatch(matchId, memberId) {
    if (!demo) {
      return writeServer('confirm_match', { p_id: matchId }, function () {
        var latest = state.matches.find(function (m) { return m.id === matchId; });
        toast(latest?.countedAt ? 'Vitória homologada.' : 'Assinatura registrada.');
        if (latest?.countedAt) carimbarPartida(matchId);
        document.getElementById(matchId)?.scrollIntoView({ block: 'nearest' });
      });
    }
    var match = state.matches.find(function (m) { return m.id === matchId; });
    if (!match) return;
    if (!match.players.some(function (p) { return p.memberId === memberId; })) return;
    if (match.confirmations[memberId] || isCancelled(match)) return;
    match.confirmations[memberId] = true;
    if (!match.countedAt && confirmedCount(match) === match.players.length) {
      match.countedAt = new Date().toISOString();
      ledgerAdd(match.winnerId, WIN_BONUS, 'vitoria', match.id);
      if (match.roomId) settleRoom(room(match.roomId), match.winnerId);
      toast('Expediente nº ' + pad(match.number) + ' homologado. Vitória de ' + member(match.winnerId).name + ' contabilizada.');
      carimbarPartida(match.id);
    } else {
      toast('Assinatura registrada. Faltam ' + (match.players.length - confirmedCount(match)) + '.');
    }
    save();
  }

  /* ---------- Moedas, agenda, recados e salas ----------
     No site publicado, tudo isso é decidido pelo banco (funções gabinete_*). Na demonstração,
     as mesmas regras rodam aqui, sobre o localStorage. */
  var WIN_BONUS = 10;
  var REASONS = {
    abertura: 'Saldo de abertura', vitoria: 'Vitória homologada', aposta: 'Aposta feita',
    aposta_retirada: 'Aposta retirada', aposta_devolvida: 'Aposta devolvida', aposta_ganha: 'Aposta ganha'
  };
  var ERRORS = {
    insufficient_coins: 'Saldo insuficiente para essa aposta.',
    bets_closed: 'As apostas desta sala já fecharam.',
    room_closed: 'Esta sala não aceita mais alterações.',
    room_full: 'A sala já tem 6 jogadores.',
    room_needs_players: 'A sala precisa de pelo menos dois jogadores.',
    room_players_mismatch: 'Os jogadores do resultado precisam ser os mesmos da sala.',
    bet_exists: 'Você já apostou nesta sala.',
    not_in_room: 'Só quem está na sala pode apostar, e só em jogadores da sala.',
    cannot_leave: 'Não é possível sair desta sala agora.',
    room_not_owned: 'Só quem abriu a sala pode fazer isso.',
    match_closed: 'Esta partida já foi homologada ou anulada.',
    must_confirm_first: 'Só quem já confirmou o resultado pode anular a partida.',
    cancel_too_soon: 'A partida só pode ser anulada 24 horas depois do registro.'
  };
  function fail(code) { throw new Error(code); }
  function nowIso() { return new Date().toISOString(); }
  function newId(prefix) { return demo ? uid(prefix) : crypto.randomUUID(); }
  function byDate(k, desc) { return function (a, b) { var d = Date.parse(a[k]) - Date.parse(b[k]); return desc ? -d : d; }; }
  function room(id) { return state.rooms.find(function (r) { return r.id === id; }); }
  function coins(id) {
    if (!demo) { var m = member(id); return m && typeof m.coins === 'number' ? m.coins : 0; }
    return state.ledger.reduce(function (s, l) { return l.memberId === id ? s + l.delta : s; }, 0);
  }
  function ledgerAdd(memberId, delta, reason, ref) {
    state.ledger.push({ memberId: memberId, delta: delta, reason: reason, ref: ref, createdAt: nowIso() });
  }
  function refundBets(r, who) {
    r.bets = r.bets.filter(function (b) {
      if (who && b.memberId !== who && b.pickId !== who) return true;
      ledgerAdd(b.memberId, b.amount, 'aposta_devolvida', r.id);
      return false;
    });
  }
  /* Pote dividido entre quem acertou, em proporção ao que apostou. Sem acertos, devolve tudo. */
  function settleRoom(r, winner) {
    if (!r || r.settledAt) return;
    var pot = 0, win = 0;
    r.bets.forEach(function (b) { pot += b.amount; if (b.pickId === winner) win += b.amount; });
    if (pot > 0 && win === 0) refundBets(r);
    else if (pot > 0) {
      var winners = r.bets.filter(function (b) { return b.pickId === winner; }), paid = 0;
      winners.forEach(function (b) {
        var v = Math.floor(b.amount * pot / win);
        if (v > 0) { ledgerAdd(b.memberId, v, 'aposta_ganha', r.id); paid += v; }
      });
      if (pot - paid > 0) {
        var top = winners.slice().sort(function (a, b) { return b.amount - a.amount || (a.memberId < b.memberId ? -1 : 1); })[0];
        ledgerAdd(top.memberId, pot - paid, 'aposta_ganha', r.id);
      }
    }
    r.settledAt = nowIso();
  }
  function local(name, a) {
    var cur = state.currentId, r;
    if (name === 'create_event') {
      state.events.push({ id: a.p_id, title: a.p_title.trim(), description: (a.p_description || '').trim(), startsAt: a.p_starts_at, createdBy: cur, createdAt: nowIso() });
    } else if (name === 'delete_event') {
      state.events = state.events.filter(function (e) { return !(e.id === a.p_id && e.createdBy === cur); });
    } else if (name === 'create_post') {
      state.posts.unshift({ id: a.p_id, authorId: cur, text: a.p_text.trim(), createdAt: nowIso() });
    } else if (name === 'delete_post') {
      state.posts = state.posts.filter(function (p) { return !(p.id === a.p_id && p.authorId === cur); });
    } else if (name === 'create_room') {
      state.rooms.unshift({ id: a.p_id, title: a.p_title.trim(), link: a.p_link, startsAt: a.p_starts_at, status: 'aberta',
        createdBy: cur, createdAt: nowIso(), matchId: null, settledAt: null, players: [cur], bets: [] });
    } else if (name === 'join_room') {
      r = room(a.p_id);
      if (!r || r.status !== 'aberta') fail('room_closed');
      if (r.players.length >= 6) fail('room_full');
      if (r.players.indexOf(cur) === -1) r.players.push(cur);
    } else if (name === 'leave_room') {
      r = room(a.p_id);
      if (!r || r.status !== 'aberta' || r.createdBy === cur) fail('cannot_leave');
      refundBets(r, cur);
      r.players = r.players.filter(function (id) { return id !== cur; });
    } else if (name === 'start_room') {
      r = room(a.p_id);
      if (!r || r.status !== 'aberta' || r.createdBy !== cur) fail('room_not_owned');
      if (r.players.length < 2) fail('room_needs_players');
      r.status = 'em_jogo';
    } else if (name === 'cancel_room') {
      r = room(a.p_id);
      if (!r || r.createdBy !== cur || r.matchId || (r.status !== 'aberta' && r.status !== 'em_jogo')) fail('room_not_owned');
      refundBets(r);
      r.status = 'cancelada';
      r.settledAt = nowIso();
    } else if (name === 'place_bet') {
      r = room(a.p_room);
      if (!r || r.status !== 'aberta') fail('bets_closed');
      if (r.players.indexOf(cur) === -1 || r.players.indexOf(a.p_pick) === -1) fail('not_in_room');
      if (r.bets.some(function (b) { return b.memberId === cur; })) fail('bet_exists');
      if (!(a.p_amount >= 1) || a.p_amount > coins(cur)) fail('insufficient_coins');
      r.bets.push({ memberId: cur, pickId: a.p_pick, amount: a.p_amount });
      ledgerAdd(cur, -a.p_amount, 'aposta', r.id);
    } else if (name === 'cancel_match') {
      var mt = state.matches.find(function (x) { return x.id === a.p_id; });
      if (!mt || !isPending(mt)) fail('match_closed');
      if (!mt.confirmations[cur]) fail('must_confirm_first');
      if (Date.now() < cancelOpensAt(mt)) fail('cancel_too_soon');
      mt.cancelledAt = nowIso();
      mt.cancelledBy = cur;
      var sr = mt.roomId && room(mt.roomId);
      if (sr) {
        sr.bets.forEach(function (b) { if (mt.confirmations[b.memberId]) ledgerAdd(b.memberId, b.amount, 'aposta_devolvida', sr.id); });
        sr.bets = [];
        sr.status = 'cancelada';
        if (!sr.settledAt) sr.settledAt = nowIso();
      }
    } else if (name === 'withdraw_bet') {
      r = room(a.p_room);
      if (!r || r.status !== 'aberta') fail('bets_closed');
      var bet = r.bets.find(function (b) { return b.memberId === cur; });
      if (bet) { r.bets = r.bets.filter(function (b) { return b !== bet; }); ledgerAdd(cur, bet.amount, 'aposta_retirada', r.id); }
    }
  }
  /* Uma ação: no site publicado vai ao banco; na demonstração roda as regras locais. */
  function act(name, args, after, errEl) {
    if (!demo) return writeServer(name, args, after, errEl);
    try { local(name, args); }
    catch (e) {
      var msg = ERRORS[e.message] || 'Não foi possível concluir a ação.';
      if (errEl && errEl.isConnected) errEl.textContent = msg; else toast(msg);
      return;
    }
    save();
    render();
    if (after) after();
  }

  /* Vitórias derivadas das partidas homologadas: cada partida conta no máximo uma vez. */
  function statsFor(id) {
    var played = 0, wins = 0, signed = 0, pending = 0;
    state.matches.forEach(function (m) {
      if (!m.players.some(function (p) { return p.memberId === id; })) return;
      if (isCounted(m)) played++;
      if (m.confirmations[id]) signed++; else if (!isCancelled(m)) pending++;
      if (isCounted(m) && m.winnerId === id) wins++;
    });
    var mem = member(id);
    return { played: played, wins: wins, signed: signed, pending: pending, decks: mem ? mem.decks.length : 0 };
  }

  var ACHIEVEMENTS = [
    { id: 'first', icon: '★', title: 'Primeira vitória homologada', desc: 'Uma vitória confirmada por toda a mesa.', test: function (s) { return s.wins >= 1; } },
    { id: 'habit', icon: '♛', title: 'Hábito perigoso', desc: 'Três vitórias homologadas.', test: function (s) { return s.wins >= 3; } },
    { id: 'drawer', icon: '▤', title: 'Gaveta cheia', desc: 'Três ou mais mazos na vitrine.', test: function (s) { return s.decks >= 3; } },
    { id: 'signed', icon: '✓', title: 'Assinatura em dia', desc: 'Jogou e não deixou nenhuma confirmação pendente.', test: function (s) { return s.played >= 1 && s.pending === 0; } },
    { id: 'regular', icon: '☕', title: 'Frequentador da mesa', desc: 'Participou de três partidas registradas.', test: function (s) { return s.played >= 3; } }
  ];

  /* ---------- Toast ---------- */
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3600);
  }

  /* ---------- Carimbo que cai ----------
     Só em momentos raros: a vitória homologada e o "Indeferido" da primeira visita.
     O carimbo desce grande e transparente, bate um pouco além e assenta na inclinação dele.
     Com movimento reduzido, só aparece (opacidade). */
  var reduzMovimento = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function carimbar(el, delay) {
    if (!el || typeof el.animate !== 'function') return;
    var base = getComputedStyle(el).transform;
    if (!base || base === 'none') base = '';
    if (reduzMovimento.matches) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: delay || 0, easing: 'ease', fill: 'backwards' });
      return;
    }
    el.animate([
      { opacity: 0, transform: base + ' scale(1.6)' },
      { opacity: 1, transform: base + ' scale(0.94)', offset: 0.7 },
      { opacity: 1, transform: base + ' scale(1)' }
    ], { duration: 420, delay: delay || 0, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
  }
  var observadorCartaz = null;
  function carimboDoCartaz(stamp) {
    if (observadorCartaz) { observadorCartaz.disconnect(); observadorCartaz = null; }
    if (!stamp || !('IntersectionObserver' in window)) return;
    try { if (sessionStorage.getItem('gdr-carimbo-inicio')) return; } catch (e) { return; }
    stamp.style.opacity = '0';
    observadorCartaz = new IntersectionObserver(function (entradas) {
      if (!entradas.some(function (e) { return e.isIntersecting; })) return;
      observadorCartaz.disconnect(); observadorCartaz = null;
      try { sessionStorage.setItem('gdr-carimbo-inicio', '1'); } catch (e) { /* sem armazenamento: cai uma vez por carga */ }
      stamp.style.opacity = '';
      carimbar(stamp, 250);
    }, { threshold: 0.6 });
    observadorCartaz.observe(stamp);
  }
  /* Espera o próximo quadro: a ficha é redesenhada depois da confirmação. */
  function carimbarPartida(matchId) {
    requestAnimationFrame(function () {
      var ficha = document.getElementById(matchId);
      carimbar(ficha && ficha.querySelector('.stamp-ok'));
    });
  }

  /* ---------- Cabeçalho: identidade de teste ---------- */
  function renderIdentity() {
    document.querySelector('.nav').hidden = !state && !backend.configured;
    document.querySelector('.identidade').hidden = !state;
    var entrar = document.querySelector('.topo-entrar');
    entrar.hidden = !!state || !backend.configured;
    entrar.disabled = authBusy;
    document.getElementById('identity-test').hidden = !demo;
    document.querySelector('[data-action="refresh"]').hidden = demo || !state;
    document.querySelector('[data-action="logout"]').hidden = demo || !state;
    if (!state) { closePop(); return; }
    document.getElementById('identity-name').textContent = me().name;
    document.getElementById('identity-avatar').src = me().avatar;
    if (!demo) return;
    var sel = document.getElementById('identity');
    sel.innerHTML = state.members.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (m.id === state.currentId ? ' selected' : '') + '>' + esc(m.name) + '</option>';
    }).join('');
    var av = document.getElementById('identity-avatar');
    av.src = me().avatar;
    av.alt = '';
  }
  function setIdentity(id) {
    if (!demo || !member(id)) return;
    state.currentId = id;
    save();
    renderIdentity();
    render();
    toast('Agora você está testando como ' + member(id).name + '.');
  }
  function renderStorageNote() {
    var n = document.getElementById('storage-note');
    if (!demo) {
      n.textContent = state ? 'Dados da comunidade. Acesso verificado pelo Discord.' : '';
      return;
    }
    if (n) n.textContent = storageOk ? 'Alterações salvas neste navegador (localStorage).' : 'Não foi possível salvar neste navegador: as alterações somem ao recarregar.';
  }

  /* ---------- Vistas ---------- */
  /* Emblema próprio do Gabinete: selo com a estrela do burocrata e o halo. */
  var EMBLEMA = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="50" cy="50" r="46" fill="none" stroke="#FEF3F2" stroke-width="3"/>' +
    '<circle cx="50" cy="50" r="39" fill="none" stroke="#FEF3F2" stroke-width="1" stroke-dasharray="2 3"/>' +
    '<polygon points="50,18 56,38 74,28 64,46 82,54 62,57 66,78 50,64 34,78 38,57 18,54 36,46 26,28 44,38" fill="#DA0F36"/>' +
    '<ellipse cx="50" cy="22" rx="18" ry="4" fill="none" stroke="#FEF3F2" stroke-width="2"/>' +
    '<rect x="38" y="70" width="24" height="7" fill="#FEF3F2"/></svg>';
  /* Clipe de papel. */
  var CLIPE = '<svg viewBox="0 0 24 64" xmlns="http://www.w3.org/2000/svg"><path d="M8 20 V48 a6 6 0 0 0 12 0 V12 a9 9 0 0 0 -18 0 V52" fill="none" stroke="#c9c3bb" stroke-width="2.6" stroke-linecap="round"/></svg>';
  function viewBoletim() {
    return '<aside class="boletim" aria-label="Novidades">' +
        '<a href="novidades-nauctis.html">' +
          '<img src="assets/nauctis/precon-terrors-of-the-abyss.jpg" alt="" width="800" height="800">' +
          '<span class="boletim-txt"><span class="kicker">Novidades · Magic</span>' +
          '<strong class="boletim-titulo">Nauctis: The Sunken Realm</strong>' +
          '<span class="boletim-desc">Vazamentos do deck Terrors of the Abyss e das cartas reveladas.</span>' +
          '<span class="boletim-link">Ler o artigo →</span></span>' +
        '</a>' +
      '</aside>';
  }
  function viewHome() {
    var pending = state.matches.filter(isPending).length;
    var done = state.matches.length - pending;
    var mine = statsFor(state.currentId).pending;
    return viewBoletim() +
      viewAgenda() +
      '<section class="hero">' +
        '<div class="hero-text">' +
          '<p class="kicker">Ofício circular nº 001 · Comunidade de Commander</p>' +
          '<h1 class="hero-title">Gabinete<br>de Decisões<br><span>Ruins</span></h1>' +
          '<p class="hero-lede">Toda jogada questionável merece protocolo, carimbo e três vias. Registre a mesa, colha as assinaturas e deixe o Gabinete homologar a vitória.</p>' +
          '<div class="hero-actions">' +
            '<a class="btn btn-primary" href="#/competicoes">Abrir a mesa</a>' +
            '<a class="btn btn-ghost" href="#/comunidade">Ver os perfis</a>' +
          '</div>' +
        '</div>' +
        '<figure class="cartaz">' +
          '<div class="cartaz-bandeira" aria-hidden="true"><span class="listras"></span>' + EMBLEMA + '<span class="listras"></span></div>' +
          '<div class="cartaz-arte">' +
            '<img src="assets/burocrata-estrellado.png" alt="Ilustração do burocrata estrelado: figura de cabeça em forma de estrela, de terno e gravata vermelha, carimbando um papel com um X enquanto o café esfria." width="1254" height="1254">' +
            '<span class="stamp stamp-hero" aria-hidden="true">Indeferido</span>' +
          '</div>' +
          '<figcaption class="cartaz-rodape"><span class="cartaz-docs" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="cartaz-lema">“Assine em três vias.”</span></figcaption>' +
        '</figure>' +
      '</section>' +
      viewRedes() +
      '<section class="ordem" aria-label="Ordem do dia">' +
        '<div class="ordem-item"><strong>' + done + '</strong><span>partidas homologadas</span></div>' +
        '<div class="ordem-item"><strong>' + pending + '</strong><span>aguardando assinaturas</span></div>' +
        '<div class="ordem-item"><strong>' + state.members.length + '</strong><span>' + (demo ? 'membros fictícios' : 'membros cadastrados') + '</span></div>' +
        '<div class="ordem-item' + (mine ? ' ordem-alert' : '') + '"><strong>' + mine + '</strong><span>pendências de ' + esc(me().name) + '</span></div>' +
      '</section>' +
      '<div class="inicio-grid">' + viewFeed() + viewRanking() + '</div>' +
      '<section class="acessos">' +
        '<a class="pasta" href="#/competicoes">' +
          '<span class="pasta-aba">Setor 01</span>' +
          '<h2>Competições</h2>' +
          '<p>A mesa de Commander: quem jogou, com qual comandante, em que bracket e quem diz que ganhou. A vitória só vale com a assinatura de todos.</p>' +
          '<span class="pasta-link">Ir para a mesa →</span>' +
        '</a>' +
        '<a class="pasta" href="#/comunidade">' +
          '<span class="pasta-aba">Setor 02</span>' +
          '<h2>Comunidade e perfis</h2>' +
          '<p>Banner, avatar, vitrine de mazos com a arte do comandante, vitórias confirmadas e conquistas de cada membro.</p>' +
          '<span class="pasta-link">Ver os membros →</span>' +
        '</a>' +
      '</section>' +
      (demo ? '<section class="aviso-acesso rasgado-baixo">' +
        '<h2>Acesso restrito a membros do Discord</h2>' +
        '<p>O Gabinete será privado para a comunidade. Nesta versão local, a entrada com Discord e a verificação de membros <strong>ainda não existem</strong>: todos os dados são fictícios e a identidade é escolhida no seletor de teste.</p>' +
        '<button class="btn btn-ghost" type="button" disabled aria-disabled="true">Entrar com Discord · em breve</button>' +
      '</section>' : '');
  }

  var REDES = [
    { id: 'twitch', nome: 'Twitch', desc: 'Partidas ao vivo', url: 'https://www.twitch.tv/gabinetededecisoesruins',
      icone: '<path d="M5 3h15v10l-5 5h-4l-3 3H6v-3H3V6zm2 2v10h3v2l2-2h3l3-3V5zm5 2h2v5h-2zm4 0h2v5h-2z" fill="currentColor"/>' },
    { id: 'instagram', nome: 'Instagram', desc: 'Bastidores e avisos', url: 'https://www.instagram.com/gabinetededecisoesruins/',
      icone: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/>' },
    { id: 'youtube', nome: 'YouTube', desc: 'Vídeos e gameplays', url: 'https://www.youtube.com/@Gabinetededecisoesruins',
      icone: '<rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 9v6l5-3z" fill="#010101"/>' }
  ];
  function viewRedes() {
    return '<section class="redes" aria-labelledby="t-redes">' +
      '<h2 id="t-redes" class="redes-titulo">Siga o Gabinete</h2>' +
      '<ul class="redes-lista">' + REDES.map(function (r) {
        return '<li><a class="rede rede-' + r.id + '" href="' + r.url + '" target="_blank" rel="noopener noreferrer">' +
          '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">' + r.icone + '</svg>' +
          '<span><b>' + r.nome + '</b><small>' + r.desc + '</small></span><span class="rede-seta" aria-hidden="true">↗</span></a></li>';
      }).join('') + '</ul>' +
    '</section>';
  }

  /* ---------- Popup do perfil (cabeçalho) ---------- */
  var popOpen = false;
  function popHtml() {
    var m = me(), s = statsFor(m.id);
    var decks = m.decks.slice(0, 4).map(function (d) {
      var img = safeImage(d.image);
      return '<li><a href="#/perfil/' + esc(m.id) + '" title="' + esc(d.name + ' · ' + d.commander) + '">' +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span class="cmd-vazio">?</span>') +
        '<span>' + esc(d.name) + '</span></a></li>';
    }).join('');
    return '<div class="pop-banner" style="background:' + bannerCss(m.banner) + '"></div>' +
      '<button type="button" class="pop-fechar" data-action="pop-close" aria-label="Fechar">×</button>' +
      '<img class="avatar pop-avatar" src="' + esc(m.avatar) + '" alt="">' +
      '<div class="pop-corpo">' +
        '<p class="pop-rotulo">Dossiê nº ' + pad(state.members.indexOf(m) + 1) + '</p>' +
        '<p class="pop-nome">' + esc(m.name) + '</p>' +
        '<p class="pop-moedas"><span class="moeda" aria-hidden="true"></span><b>' + coins(m.id) + '</b> moedas</p>' +
        '<dl class="pop-stats">' +
          '<div><dt>Vitórias</dt><dd>' + s.wins + '</dd></div>' +
          '<div><dt>Partidas</dt><dd>' + s.played + '</dd></div>' +
          '<div' + (s.pending ? ' class="pop-alerta"' : '') + '><dt>Pendências</dt><dd>' + s.pending + '</dd></div>' +
        '</dl>' +
        '<p class="pop-sub">Mazos (' + m.decks.length + ')</p>' +
        (decks ? '<ul class="pop-mazos">' + decks + '</ul>' : '<p class="pop-vazio">Nenhum mazo na vitrine ainda.</p>') +
        '<div class="pop-acoes">' +
          '<a class="btn btn-primary btn-sm" href="#/perfil/' + esc(m.id) + '">Ver perfil completo</a>' +
          (s.pending ? '<a class="btn btn-ghost-dark btn-sm" href="#/competicoes" data-action="pop-pendencias">Assinar pendências</a>' : '') +
        '</div>' +
      '</div>';
  }
  function togglePop() { if (popOpen) closePop(true); else openPop(); }
  function openPop() {
    if (!state) return;
    var pop = document.getElementById('perfil-pop');
    pop.innerHTML = popHtml();
    pop.hidden = false;
    popOpen = true;
    document.querySelector('.perfil-btn').setAttribute('aria-expanded', 'true');
    pop.querySelector('.pop-fechar').focus();
  }
  function closePop(focusBack) {
    var pop = document.getElementById('perfil-pop');
    if (!pop || !popOpen) return;
    pop.hidden = true;
    popOpen = false;
    var btn = document.querySelector('.perfil-btn');
    btn.setAttribute('aria-expanded', 'false');
    if (focusBack) btn.focus();
  }

  /* Classificação: vitórias homologadas; empate desfeito por aproveitamento e depois por partidas. */
  function viewRanking() {
    var rows = state.members.map(function (m) {
      var s = statsFor(m.id);
      return { m: m, wins: s.wins, played: s.played, rate: s.played ? s.wins / s.played : 0 };
    }).sort(function (a, b) {
      return b.wins - a.wins || b.rate - a.rate || b.played - a.played || a.m.name.localeCompare(b.m.name, 'pt-BR');
    });
    var pos = 0;
    var body = rows.map(function (r, i) {
      var prev = rows[i - 1];
      if (!prev || prev.wins !== r.wins || prev.rate !== r.rate || prev.played !== r.played) pos = i + 1;
      var isMe = r.m.id === state.currentId;
      return '<tr class="' + (pos <= 3 && r.wins ? 'rank-podio rank-' + pos : '') + (isMe ? ' rank-eu' : '') + '">' +
        '<td class="rank-pos">' + (pos === 1 && r.wins ? '<span aria-hidden="true">♛</span> ' : '') + pos + 'º</td>' +
        '<td class="rank-membro"><a href="#/perfil/' + esc(r.m.id) + '"><img class="avatar avatar-xs" src="' + esc(r.m.avatar) + '" alt="">' + esc(r.m.name) + '</a>' + (isMe ? ' <span class="voce">você</span>' : '') + '</td>' +
        '<td class="rank-num"><strong>' + r.wins + '</strong></td>' +
        '<td class="rank-num">' + r.played + '</td>' +
        '<td class="rank-num">' + (r.played ? Math.round(r.rate * 100) + '%' : '—') + '</td>' +
      '</tr>';
    }).join('');
    return '<section class="ranking" aria-labelledby="t-ranking">' +
      '<h2 id="t-ranking" class="bloco-titulo">Quadro de honra</h2>' +
      '<div class="ranking-folha">' +
        '<p class="ranking-nota">Só contam partidas homologadas, com a assinatura de toda a mesa.</p>' +
        '<div class="ranking-rolagem"><table class="ranking-tabela">' +
          '<thead><tr><th scope="col">Pos.</th><th scope="col">Membro</th><th scope="col" class="rank-num">Vitórias</th><th scope="col" class="rank-num">Partidas</th><th scope="col" class="rank-num">Aproveit.</th></tr></thead>' +
          '<tbody>' + body + '</tbody>' +
        '</table></div>' +
      '</div>' +
    '</section>';
  }

  /* ----- Agenda (topo do Início) ----- */
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var agendaMonth = null, agendaDay = null, eventFormOpen = false;
  /* Rascunhos dos campos (data-keep), para nada se perder quando a página é redesenhada. */
  var keep = {};
  function kv(k, d) { return keep[k] != null ? keep[k] : d; }
  function clearKeep(prefix) { Object.keys(keep).forEach(function (k) { if (k.indexOf(prefix) === 0) delete keep[k]; }); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmtDia(k) { var p = k.split('-'); return Number(p[2]) + ' de ' + MESES[Number(p[1]) - 1]; }
  function fmtHora(iso) { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function localIso(date, time) {
    var d = String(date || '').split('-').map(Number), t = String(time || '').split(':').map(Number);
    if (d.length !== 3 || d.some(isNaN)) return null;
    var dt = new Date(d[0], d[1] - 1, d[2], t[0] || 0, t[1] || 0);
    return isNaN(dt) ? null : dt.toISOString();
  }
  function nomeLink(id) {
    var m = member(id);
    return m ? '<a href="#/perfil/' + esc(m.id) + '">' + esc(m.name) + '</a>' : 'Alguém';
  }
  function eventoItem(e) {
    var d = new Date(e.startsAt);
    var own = e.createdBy === state.currentId;
    return '<li class="evento' + (Date.parse(e.startsAt) < Date.now() ? ' evento-passado' : '') + '">' +
      '<span class="evento-data" aria-hidden="true"><b>' + d.getDate() + '</b>' + MESES[d.getMonth()].slice(0, 3) + '</span>' +
      '<div class="evento-corpo">' +
        '<p class="evento-titulo">' + esc(e.title) + '</p>' +
        '<p class="evento-meta">' + esc(fmtDia(ymd(d))) + ', ' + esc(fmtHora(e.startsAt)) + ' · por ' + nomeLink(e.createdBy) + '</p>' +
        (e.description ? '<p class="evento-desc">' + esc(e.description) + '</p>' : '') +
      '</div>' +
      (own ? '<button type="button" class="btn btn-link btn-sm btn-perigo" data-action="event-del" data-id="' + esc(e.id) + '" aria-label="Remover o evento ' + esc(e.title) + '">Remover</button>' : '') +
    '</li>';
  }
  function viewAgenda() {
    var today = new Date();
    if (!agendaMonth) agendaMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    var y = agendaMonth.getFullYear(), mo = agendaMonth.getMonth();
    var events = state.events.slice().sort(byDate('startsAt'));
    var byDay = {};
    events.forEach(function (e) { var k = ymd(new Date(e.startsAt)); (byDay[k] = byDay[k] || []).push(e); });
    var cells = DIAS.map(function (d) { return '<span class="cal-semana" aria-hidden="true">' + d + '</span>'; }).join('');
    for (var i = 0; i < new Date(y, mo, 1).getDay(); i++) cells += '<span class="cal-vazio" aria-hidden="true"></span>';
    var days = new Date(y, mo + 1, 0).getDate();
    for (var d = 1; d <= days; d++) {
      var k = ymd(new Date(y, mo, d)), n = (byDay[k] || []).length;
      cells += '<button type="button" class="cal-dia' + (k === ymd(today) ? ' cal-hoje' : '') + (k === agendaDay ? ' cal-sel' : '') + (n ? ' cal-tem' : '') + '"' +
        ' data-action="agenda-day" data-d="' + k + '" aria-pressed="' + (k === agendaDay) + '"' +
        ' aria-label="' + d + ' de ' + MESES[mo] + (n ? ', ' + n + (n === 1 ? ' evento' : ' eventos') : '') + '">' +
        d + (n ? '<i aria-hidden="true"></i>' : '') + '</button>';
    }
    var list, titulo;
    if (agendaDay) { list = byDay[agendaDay] || []; titulo = 'Em ' + fmtDia(agendaDay); }
    else {
      var corte = Date.now() - 3 * 3600 * 1000;
      list = events.filter(function (e) { return Date.parse(e.startsAt) >= corte; }).slice(0, 5);
      titulo = 'Próximos eventos';
    }
    var form = eventFormOpen
      ? '<form id="event-form" class="evento-form" novalidate>' +
          '<label class="campo"><span>Título</span><input type="text" data-keep="evTitle" maxlength="80" placeholder="Ex.: Gameplay de sexta no Convoke" value="' + esc(kv('evTitle', '')) + '"></label>' +
          '<div class="evento-form-linha">' +
            '<label class="campo"><span>Data</span><input type="date" data-keep="evDate" value="' + esc(kv('evDate', agendaDay || ymd(today))) + '"></label>' +
            '<label class="campo"><span>Hora</span><input type="time" data-keep="evTime" value="' + esc(kv('evTime', '20:00')) + '"></label>' +
          '</div>' +
          '<label class="campo"><span>Detalhes (opcional)</span><textarea data-keep="evDesc" maxlength="280" rows="2" placeholder="Bracket, link da sala, o que levar…">' + esc(kv('evDesc', '')) + '</textarea></label>' +
          '<p class="form-erro" id="event-erro" role="alert"></p>' +
          '<div class="form-botoes"><button type="submit" class="btn btn-primary btn-sm">Marcar na agenda</button>' +
          '<button type="button" class="btn btn-link btn-sm" data-action="event-cancel">Cancelar</button></div>' +
        '</form>'
      : '<button type="button" class="btn btn-primary btn-sm agenda-novo" data-action="event-open">+ Marcar evento</button>';
    return '<section class="agenda" aria-labelledby="t-agenda">' +
      '<h2 id="t-agenda" class="bloco-titulo">Agenda do Gabinete</h2>' +
      '<div class="agenda-folha">' +
        '<div class="calendario">' +
          '<div class="cal-cab">' +
            '<button type="button" class="cal-nav" data-action="agenda-mes" data-delta="-1" aria-label="Mês anterior">‹</button>' +
            '<p class="cal-mes" aria-live="polite">' + MESES[mo] + ' de ' + y + '</p>' +
            '<button type="button" class="cal-nav" data-action="agenda-mes" data-delta="1" aria-label="Próximo mês">›</button>' +
          '</div>' +
          '<div class="cal-grade">' + cells + '</div>' +
        '</div>' +
        '<div class="agenda-lista">' +
          '<div class="agenda-lista-cab"><p class="agenda-titulo">' + esc(titulo) + '</p>' +
            (agendaDay ? '<button type="button" class="btn btn-link btn-sm" data-action="agenda-day" data-d="">Ver próximos</button>' : '') + '</div>' +
          (list.length ? '<ul class="eventos">' + list.map(eventoItem).join('') + '</ul>'
            : '<p class="vazio-papel">' + (agendaDay ? 'Nada marcado neste dia.' : 'Nenhum evento marcado. Que tal o primeiro?') + '</p>') +
          form +
        '</div>' +
      '</div>' +
    '</section>';
  }
  function submitEvent() {
    var err = document.getElementById('event-erro');
    var title = kv('evTitle', '').trim();
    var when = localIso(kv('evDate', agendaDay || ymd(new Date())), kv('evTime', '20:00'));
    if (!title) { err.textContent = 'Dê um título ao evento.'; return; }
    if (!when) { err.textContent = 'Escolha a data do evento.'; return; }
    act('create_event', { p_id: newId('e'), p_title: title, p_description: kv('evDesc', '').trim(), p_starts_at: when }, function () {
      clearKeep('ev');
      eventFormOpen = false;
      var dt = new Date(when);
      agendaDay = ymd(dt);
      agendaMonth = new Date(dt.getFullYear(), dt.getMonth(), 1);
      render();
      toast('Evento marcado na agenda.');
    }, err);
  }

  /* ----- Mural (feed) ----- */
  var feedLimit = 12;
  function feedItems() {
    var items = state.posts.map(function (p) { return { t: p.createdAt, post: p }; });
    state.matches.forEach(function (m) {
      items.push({ t: m.createdAt, icon: '✎', html: nomeLink(m.registeredBy) + ' registrou o expediente nº ' + pad(m.number) + '.' });
      if (m.cancelledAt) items.push({ t: m.cancelledAt, icon: '✕', html: nomeLink(m.cancelledBy) + ' anulou o expediente nº ' + pad(m.number) + '.' });
      if (m.countedAt) items.push({ t: m.countedAt, icon: '♛', html: 'Vitória de ' + nomeLink(m.winnerId) + ' homologada no expediente nº ' + pad(m.number) + '. +' + WIN_BONUS + ' moedas.' });
    });
    state.events.forEach(function (e) {
      items.push({ t: e.createdAt, icon: '▦', html: nomeLink(e.createdBy) + ' marcou “' + esc(e.title) + '” para ' + esc(fmtDia(ymd(new Date(e.startsAt)))) + '.' });
    });
    state.rooms.forEach(function (r) {
      items.push({ t: r.createdAt, icon: '◎', html: nomeLink(r.createdBy) + ' abriu a sala “' + esc(r.title) + '” no Convoke.' });
    });
    return items.filter(function (i) { return i.t && !isNaN(Date.parse(i.t)); }).sort(byDate('t', true));
  }
  function viewFeed() {
    var items = feedItems();
    var shown = items.slice(0, feedLimit);
    var txt = kv('postText', '');
    return '<section class="feed" aria-labelledby="t-feed">' +
      '<h2 id="t-feed" class="bloco-titulo">Mural do Gabinete</h2>' +
      '<form id="post-form" class="recado-form" novalidate>' +
        '<textarea data-keep="postText" id="post-text" maxlength="280" rows="2" aria-label="Recado para a comunidade" placeholder="Deixe um recado para a comunidade…">' + esc(txt) + '</textarea>' +
        '<div class="recado-pe"><span class="recado-cont" id="post-count">' + txt.length + '/280</span>' +
        '<button type="submit" class="btn btn-primary btn-sm">Publicar recado</button></div>' +
        '<p class="form-erro" id="post-erro" role="alert"></p>' +
      '</form>' +
      (items.length ? '<ol class="feed-lista">' + shown.map(function (i) {
        if (i.post) {
          var p = i.post, a = member(p.authorId) || { name: 'Membro removido', avatar: '' };
          return '<li class="feed-item recado">' +
            '<img class="avatar avatar-sm" src="' + esc(a.avatar) + '" alt="">' +
            '<div class="feed-corpo"><p class="feed-meta">' + nomeLink(p.authorId) + ' · <time datetime="' + esc(p.createdAt) + '">' + esc(fmtDate(p.createdAt)) + '</time></p>' +
            '<p class="recado-texto">' + esc(p.text) + '</p></div>' +
            (p.authorId === state.currentId ? '<button type="button" class="btn btn-link btn-sm btn-perigo" data-action="post-del" data-id="' + esc(p.id) + '">Apagar</button>' : '') +
          '</li>';
        }
        return '<li class="feed-item atividade"><span class="feed-icone" aria-hidden="true">' + i.icon + '</span>' +
          '<div class="feed-corpo"><p>' + i.html + '</p><p class="feed-meta"><time datetime="' + esc(i.t) + '">' + esc(fmtDate(i.t)) + '</time></p></div></li>';
      }).join('') + '</ol>' : '<p class="vazio">O mural ainda está em branco.</p>') +
      (items.length > shown.length ? '<button type="button" class="btn btn-ghost btn-sm feed-mais" data-action="feed-more">Mostrar mais</button>' : '') +
    '</section>';
  }
  function submitPost() {
    var err = document.getElementById('post-erro');
    var text = kv('postText', '').trim();
    if (!text) { err.textContent = 'Escreva o recado antes de publicar.'; return; }
    act('create_post', { p_id: newId('r'), p_text: text }, function () {
      clearKeep('postText');
      render();
      toast('Recado publicado no mural.');
    }, err);
  }

  /* ----- Salas do Convoke e apostas ----- */
  var roomFormOpen = false;
  function validateConvoke(input) {
    var s = String(input || '').trim();
    if (!s) return { ok: false, msg: 'Cole o link da sala no Convoke.' };
    var u;
    try { u = new URL(s); } catch (e) { return { ok: false, msg: 'Cole o endereço completo, começando com https://' }; }
    if (u.protocol !== 'https:') return { ok: false, msg: 'O link precisa usar HTTPS.' };
    if (u.username || u.password || u.port) return { ok: false, msg: 'Use o endereço padrão do Convoke.' };
    if (u.hostname !== 'convoke.games' && !/\.convoke\.games$/.test(u.hostname)) return { ok: false, msg: 'Só aceitamos links de convoke.games.' };
    if (u.href.length > 300) return { ok: false, msg: 'O link é longo demais.' };
    return { ok: true, url: u.href };
  }
  /* Só abrimos links que passam na mesma validação (dados antigos ou de outra origem). */
  function salaLink(r) { var v = validateConvoke(r.link); return v.ok ? v.url : ''; }
  var STATUS_SALA = {
    aberta: ['Aberta · apostas abertas', 'pill-ok'],
    em_jogo: ['Em jogo · apostas fechadas', 'pill-wait'],
    encerrada: ['Aguardando homologação', 'pill-wait']
  };
  function salaCard(r) {
    var cur = state.currentId;
    var inRoom = r.players.indexOf(cur) !== -1, owner = r.createdBy === cur;
    var myBet = r.bets.find(function (b) { return b.memberId === cur; });
    var pot = r.bets.reduce(function (s, b) { return s + b.amount; }, 0);
    var match = r.matchId && state.matches.find(function (m) { return m.id === r.matchId; });
    var st = STATUS_SALA[r.status] || ['Encerrada', 'pill-ok'];
    var link = salaLink(r);
    var players = r.players.map(function (id) {
      var m = member(id) || { name: '?', avatar: '' };
      var onMe = r.bets.filter(function (b) { return b.pickId === id; }).reduce(function (s, b) { return s + b.amount; }, 0);
      return '<li><img class="avatar avatar-xs" src="' + esc(m.avatar) + '" alt=""> ' + nomeLink(id) +
        (id === r.createdBy ? ' <small>(abriu)</small>' : '') + (onMe ? ' <span class="sala-odd">' + onMe + ' apostadas</span>' : '') + '</li>';
    }).join('');
    var bets = r.bets.map(function (b) {
      return '<li>' + nomeLink(b.memberId) + ' apostou <b>' + b.amount + '</b> em ' + nomeLink(b.pickId) + '</li>';
    }).join('');
    var acoes = [];
    if (r.status === 'aberta' && !inRoom && r.players.length < 6) acoes.push('<button type="button" class="btn btn-primary btn-sm" data-action="room-join" data-id="' + esc(r.id) + '">Entrar na sala</button>');
    if ((r.status === 'aberta' || r.status === 'em_jogo') && inRoom && !r.matchId && r.players.length >= 2)
      acoes.push('<button type="button" class="btn btn-primary btn-sm" data-action="room-result" data-id="' + esc(r.id) + '">Registrar resultado</button>');
    if (r.status === 'aberta' && owner) acoes.push('<button type="button" class="btn btn-ghost-dark btn-sm" data-action="room-start" data-id="' + esc(r.id) + '"' + (r.players.length < 2 ? ' disabled' : '') + '>Começar partida (fecha apostas)</button>');
    if (r.status === 'aberta' && inRoom && !owner) acoes.push('<button type="button" class="btn btn-link btn-sm" data-action="room-leave" data-id="' + esc(r.id) + '">Sair da sala</button>');
    if (owner && !r.matchId && (r.status === 'aberta' || r.status === 'em_jogo')) acoes.push('<button type="button" class="btn btn-link btn-sm btn-perigo" data-action="room-cancel" data-id="' + esc(r.id) + '">Cancelar sala</button>');
    var apostar = '';
    if (r.status === 'aberta' && inRoom) {
      if (myBet) apostar = '<p class="sala-minha">Sua aposta: <b>' + myBet.amount + '</b> em ' + nomeLink(myBet.pickId) + '. <button type="button" class="btn btn-link btn-sm" data-action="bet-withdraw" data-id="' + esc(r.id) + '">Retirar aposta</button></p>';
      else {
        var saldo = coins(cur);
        apostar = saldo < 1 ? '<p class="sala-minha">Sem moedas para apostar.</p>' :
          '<form class="aposta-form" data-room="' + esc(r.id) + '" novalidate>' +
            '<label class="campo"><span>Apostar em</span><select data-keep="bp-' + esc(r.id) + '">' + r.players.map(function (id) {
              return '<option value="' + esc(id) + '"' + (kv('bp-' + r.id, cur) === id ? ' selected' : '') + '>' + esc((member(id) || {}).name) + '</option>';
            }).join('') + '</select></label>' +
            '<label class="campo"><span>Moedas (saldo ' + saldo + ')</span><input type="number" min="1" max="' + saldo + '" step="1" inputmode="numeric" data-keep="ba-' + esc(r.id) + '" value="' + esc(kv('ba-' + r.id, Math.min(10, saldo))) + '"></label>' +
            '<button type="submit" class="btn btn-primary btn-sm">Apostar</button>' +
            '<p class="form-erro" role="alert"></p>' +
          '</form>';
      }
    }
    return '<article class="sala" id="sala-' + esc(r.id) + '">' +
      '<header class="sala-cab"><div><p class="sala-rotulo">Sala do Convoke' + (r.startsAt ? ' · ' + esc(fmtDate(r.startsAt)) : '') + '</p>' +
        '<h3>' + esc(r.title) + '</h3></div><span class="pill ' + st[1] + '">' + esc(st[0]) + '</span></header>' +
      (link ? '<a class="btn btn-ghost-dark btn-sm sala-link" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">Entrar no Convoke ↗</a>' : '') +
      '<div class="sala-grade">' +
        '<div><p class="sala-sub">Jogadores (' + r.players.length + '/6)</p><ul class="sala-jogadores">' + players + '</ul></div>' +
        '<div><p class="sala-sub">Pote: <b>' + pot + '</b> moedas</p>' + (bets ? '<ul class="sala-apostas">' + bets + '</ul>' : '<p class="vazio-papel">Nenhuma aposta ainda.</p>') + '</div>' +
      '</div>' +
      apostar +
      (match ? '<p class="sala-minha">Resultado no <a href="#/competicoes" data-action="goto-match" data-id="' + esc(match.id) + '">expediente nº ' + pad(match.number) + '</a>. O pote é pago quando a mesa homologar.</p>' : '') +
      (acoes.length ? '<div class="sala-acoes">' + acoes.join('') + '</div>' : '') +
    '</article>';
  }
  function viewSalas() {
    var rooms = state.rooms.filter(function (r) { return r.status === 'aberta' || r.status === 'em_jogo' || (r.status === 'encerrada' && !r.settledAt); });
    var form = roomFormOpen
      ? '<form id="room-form" class="sala sala-form" novalidate>' +
          '<label class="campo"><span>Nome da sala</span><input type="text" maxlength="80" data-keep="rmTitle" placeholder="Ex.: Mesa de sexta · bracket 3" value="' + esc(kv('rmTitle', '')) + '"></label>' +
          '<label class="campo"><span>Link da sala no Convoke</span><input type="url" maxlength="300" data-keep="rmLink" placeholder="https://convoke.games/…" value="' + esc(kv('rmLink', '')) + '"></label>' +
          '<div class="evento-form-linha">' +
            '<label class="campo"><span>Data (opcional)</span><input type="date" data-keep="rmDate" value="' + esc(kv('rmDate', '')) + '"></label>' +
            '<label class="campo"><span>Hora</span><input type="time" data-keep="rmTime" value="' + esc(kv('rmTime', '21:00')) + '"></label>' +
          '</div>' +
          '<p class="form-erro" id="room-erro" role="alert"></p>' +
          '<div class="form-botoes"><button type="submit" class="btn btn-primary btn-sm">Abrir sala</button>' +
          '<button type="button" class="btn btn-link btn-sm" data-action="room-form-cancel">Cancelar</button></div>' +
        '</form>'
      : '';
    return '<section class="salas" aria-labelledby="t-salas">' +
      '<div class="salas-cab"><h2 id="t-salas" class="bloco-titulo">Salas do Convoke</h2>' +
        (roomFormOpen ? '' : '<button type="button" class="btn btn-primary btn-sm" data-action="room-form-open">+ Abrir sala</button>') + '</div>' +
      '<p class="salas-nota">Abra uma sala, deixe o link do Convoke e chame a mesa. Enquanto a sala está aberta, cada jogador pode apostar moedas em quem vai ganhar; quem acertar divide o pote quando a partida for homologada. Toda vitória homologada vale +' + WIN_BONUS + ' moedas.</p>' +
      form +
      (rooms.length ? '<div class="salas-lista">' + rooms.map(salaCard).join('') + '</div>' : (roomFormOpen ? '' : '<p class="vazio">Nenhuma sala aberta agora.</p>')) +
    '</section>';
  }
  function submitRoom() {
    var err = document.getElementById('room-erro');
    var title = kv('rmTitle', '').trim();
    var link = validateConvoke(kv('rmLink', ''));
    if (!title) { err.textContent = 'Dê um nome à sala.'; return; }
    if (!link.ok) { err.textContent = link.msg; return; }
    var when = kv('rmDate', '') ? localIso(kv('rmDate', ''), kv('rmTime', '21:00')) : null;
    act('create_room', { p_id: newId('s'), p_title: title, p_link: link.url, p_starts_at: when }, function () {
      clearKeep('rm');
      roomFormOpen = false;
      render();
      toast('Sala aberta. Chame a mesa!');
    }, err);
  }
  function submitBet(form) {
    var id = form.dataset.room, err = form.querySelector('.form-erro');
    var pick = form.querySelector('select').value;
    var amount = Number(form.querySelector('input').value);
    if (!Number.isInteger(amount) || amount < 1) { err.textContent = 'Aposte um número inteiro de moedas.'; return; }
    if (amount > coins(state.currentId)) { err.textContent = ERRORS.insufficient_coins; return; }
    act('place_bet', { p_room: id, p_pick: pick, p_amount: amount }, function () {
      clearKeep('ba-' + id); clearKeep('bp-' + id);
      toast('Aposta registrada: ' + amount + ' moedas em ' + member(pick).name + '.');
    }, err);
  }

  /* ----- Competições ----- */
  var draft = null;
  var formOpen = false;
  function newDraft() {
    var ids = state.members.slice(0, 4).map(function (m) { return m.id; });
    if (ids.indexOf(state.currentId) === -1) ids[0] = state.currentId;
    return {
      requestId: demo ? null : crypto.randomUUID(),
      bracket: 2,
      winnerIdx: null,
      seats: ids.map(function (id) { return seatDraft(id); })
    };
  }
  function newDraftFromRoom(r) {
    return { requestId: demo ? null : crypto.randomUUID(), bracket: 2, winnerIdx: null, roomId: r.id,
      seats: r.players.map(function (id) { return seatDraft(id); }) };
  }
  function seatDraft(id) {
    var m = member(id);
    var d = m && m.decks[0];
    return { memberId: id, deckId: d ? d.id : '__outro', other: '' };
  }

  function seatPlayer(match, p, idx) {
    var m = member(p.memberId) || { name: 'Membro removido', avatar: '', id: p.memberId };
    var confirmed = !!match.confirmations[p.memberId];
    var isWinner = match.winnerId === p.memberId;
    var isMe = p.memberId === state.currentId;
    var counted = isCounted(match);
    var img = safeImage(p.image);
    var status = confirmed
      ? '<span class="pill pill-ok">✓ Confirmou</span>'
      : '<span class="pill pill-wait">Pendente</span>';
    var action = '';
    if (!confirmed && !isCancelled(match) && (isMe || demo)) {
      action = isMe
        ? '<button class="btn btn-primary btn-sm" data-action="confirm" data-match="' + esc(match.id) + '" data-member="' + esc(p.memberId) + '">Confirmar resultado</button>'
        : '<button class="btn btn-link btn-sm" data-action="as" data-member="' + esc(p.memberId) + '" title="Troca a identidade de teste (não é login)">Testar como ' + esc(m.name.split(' ')[0]) + '</button>';
    }
    var winTag = isWinner
      ? (counted ? '<span class="tag tag-win">♛ Vitória homologada</span>' : '<span class="tag tag-claim">♛ Vencedor indicado</span>')
      : '';
    return '<div class="assento' + (isWinner ? ' assento-vencedor' : '') + (confirmed ? ' assento-ok' : '') + (isMe ? ' assento-eu' : '') + '">' +
      '<div class="assento-topo">' +
        '<img class="avatar avatar-sm" src="' + esc(m.avatar) + '" alt="">' +
        '<div class="assento-nome"><a href="#/perfil/' + esc(m.id) + '">' + esc(m.name) + '</a>' + (isMe ? ' <span class="voce">você</span>' : '') + '</div>' +
        status +
      '</div>' +
      '<div class="assento-cmd">' +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span class="cmd-vazio">?</span>') +
        '<span>' + esc(p.commander) + '</span>' +
      '</div>' +
      (winTag || action ? '<div class="assento-pe">' + winTag + action + '</div>' : '') +
    '</div>';
  }

  function matchCard(match) {
    var counted = isCounted(match);
    var n = confirmedCount(match), total = match.players.length;
    var half = Math.ceil(total / 2);
    var left = match.players.slice(0, half), right = match.players.slice(half);
    var winner = member(match.winnerId);
    var missing = match.players.filter(function (p) { return !match.confirmations[p.memberId]; })
      .map(function (p) { return (member(p.memberId) || {}).name; });
    var reg = member(match.registeredBy);
    var cancelled = isCancelled(match);
    var anular = '';
    if (isPending(match) && match.confirmations[state.currentId]) {
      var abre = cancelOpensAt(match);
      anular = Date.now() >= abre
        ? '<button type="button" class="btn btn-link btn-sm btn-perigo" data-action="match-cancel" data-id="' + esc(match.id) + '">Anular partida</button>'
        : '<span class="ficha-reg">Se faltar assinatura, você poderá anular a partida a partir de ' + esc(fmtDate(new Date(abre).toISOString())) + '.</span>';
    }
    var quem = member(match.cancelledBy);
    return '<div class="pilha"><article class="ficha perfurado' + (counted ? ' ficha-ok' : '') + (cancelled ? ' ficha-anulada' : '') + '" id="' + esc(match.id) + '">' +
      '<header class="ficha-cab">' +
        '<span class="ficha-num">Expediente nº ' + pad(match.number) + '</span>' +
        '<span class="ficha-meta">' + esc(fmtDate(match.createdAt)) + ' · ' + esc(bracketLabel(match.bracket)) + (match.roomId && room(match.roomId) ? ' · Sala “' + esc(room(match.roomId).title) + '”' : '') + (match.sample ? ' · <em>exemplo</em>' : '') + '</span>' +
      '</header>' +
      '<div class="mesa">' +
        '<div class="mesa-lado">' + left.map(function (p, i) { return seatPlayer(match, p, i); }).join('') + '</div>' +
        '<div class="mesa-centro" aria-hidden="true"><div class="feltro">' +
          '<span class="feltro-label">Mesa</span>' +
          '<span class="feltro-n">' + n + '/' + total + '</span>' +
          '<span class="feltro-label">assinaturas</span>' +
        '</div></div>' +
        '<div class="mesa-lado">' + right.map(function (p, i) { return seatPlayer(match, p, i + half); }).join('') + '</div>' +
      '</div>' +
      '<footer class="ficha-pe">' +
        '<div class="ficha-resumo">' +
          (cancelled
            ? '<p><strong>Partida anulada</strong> por ' + esc(quem ? quem.name : '—') + ' em ' + esc(fmtDate(match.cancelledAt)) + '. Não conta para ninguém.' +
                (match.roomId ? ' As apostas de quem assinou foram devolvidas; quem não assinou perdeu a aposta.' : '') + '</p>'
            : counted
            ? '<p><strong>Resultado homologado.</strong> Vitória de ' + esc(winner ? winner.name : '?') + ' contabilizada em ' + esc(fmtDate(match.countedAt)) + '.</p>'
            : '<p><strong>Vencedor indicado: ' + esc(winner ? winner.name : '?') + '.</strong> A vitória ainda não conta. Faltam: ' + esc(missing.join(', ')) + '.</p>') +
          '<p class="ficha-reg">Registrado por ' + esc(reg ? reg.name : '—') + '</p>' +
          (anular ? '<div class="ficha-anular">' + anular + '</div>' : '') +
        '</div>' +
        (cancelled
          ? '<span class="stamp stamp-nulo">Anulada</span>'
          : counted
          ? '<span class="stamp stamp-ok">Homologada</span>'
          : '<span class="stamp stamp-wait">Aguardando ' + n + '/' + total + '</span>') +
      '</footer>' +
    '</article></div>';
  }

  function commanderOptions(seat) {
    var m = member(seat.memberId);
    var opts = (m ? m.decks : []).map(function (d) {
      return '<option value="' + esc(d.id) + '"' + (seat.deckId === d.id ? ' selected' : '') + '>' + esc(d.commander) + ' — ' + esc(d.name) + '</option>';
    });
    opts.push('<option value="__outro"' + (seat.deckId === '__outro' ? ' selected' : '') + '>Outro comandante (digitar)…</option>');
    return opts.join('');
  }

  function viewForm() {
    if (!draft) draft = newDraft();
    var rows = draft.seats.map(function (s, i) {
      var memberOpts = state.members.map(function (m) {
        return '<option value="' + esc(m.id) + '"' + (m.id === s.memberId ? ' selected' : '') + '>' + esc(m.name) + '</option>';
      }).join('');
      return '<fieldset class="linha-jogador">' +
        '<legend>Jogador ' + (i + 1) + '</legend>' +
        (draft.roomId
          ? '<div class="campo"><span>Participante</span><p class="campo-fixo">' + esc((member(s.memberId) || {}).name) + '</p></div>'
          : '<label class="campo"><span>Participante</span><select data-draft="member" data-i="' + i + '">' + memberOpts + '</select></label>') +
        '<label class="campo"><span>Comandante</span><select data-draft="deck" data-i="' + i + '">' + commanderOptions(s) + '</select></label>' +
        (s.deckId === '__outro'
          ? '<label class="campo"><span>Nome do comandante</span><input type="text" maxlength="80" data-draft="other" data-i="' + i + '" value="' + esc(s.other) + '" placeholder="Ex.: Kenrith, the Returned King"></label>'
          : '') +
        '<label class="campo-radio"><input type="radio" name="winner" aria-label="Jogador ' + (i + 1) + ' venceu" data-draft="winner" data-i="' + i + '"' + (draft.winnerIdx === i ? ' checked' : '') + '> <span>Venceu</span></label>' +
        (draft.seats.length > 2 && !draft.roomId ? '<button type="button" class="btn btn-link btn-sm" data-action="seat-remove" data-i="' + i + '" aria-label="Remover jogador ' + (i + 1) + '">Remover</button>' : '') +
      '</fieldset>';
    }).join('');
    var bracketOpts = D.BRACKETS.map(function (b) {
      return '<option value="' + b.id + '"' + (Number(draft.bracket) === b.id ? ' selected' : '') + '>' + esc(b.label) + '</option>';
    }).join('');
    return '<div class="pilha"><form class="ficha ficha-form perfurado" id="match-form" novalidate>' +
      '<header class="ficha-cab"><span class="ficha-num">Novo expediente' + (demo ? ' · nº ' + pad(state.nextNumber) : '') + '</span><span class="ficha-meta">' +
        (draft.roomId && room(draft.roomId) ? 'Resultado da sala “' + esc(room(draft.roomId).title) + '”' : 'Registrado por ' + esc(me().name)) + '</span></header>' +
      '<div class="form-corpo">' +
        '<label class="campo campo-bracket"><span>Bracket da mesa</span><select data-draft="bracket">' + bracketOpts + '</select></label>' +
        rows +
        '<div class="form-acoes">' +
          (draft.seats.length < Math.min(6, state.members.length) && !draft.roomId ? '<button type="button" class="btn btn-ghost-dark btn-sm" data-action="seat-add">+ Adicionar jogador</button>' : '') +
          '<p class="form-erro" id="form-erro" role="alert"></p>' +
          '<div class="form-botoes">' +
            '<button type="submit" class="btn btn-primary">Protocolar partida</button>' +
            '<button type="button" class="btn btn-link btn-sm" data-action="form-cancel">Cancelar</button>' +
          '</div>' +
        '</div>' +
        '<p class="form-nota">Cada participante confirma com ' + (demo ? 'a própria identidade de teste' : 'sua própria conta') + '. A vitória só conta quando todos confirmarem.</p>' +
      '</div>' +
    '</form></div>';
  }

  var matchFilter = 'todas';
  function viewCompeticoes() {
    var list = state.matches.slice().sort(function (a, b) { return b.number - a.number; });
    var pend = list.filter(isPending);
    var done = list.filter(isCounted);
    var mine = pend.filter(function (m) { return m.players.some(function (p) { return p.memberId === state.currentId && !m.confirmations[p.memberId]; }); });
    var nulas = list.filter(isCancelled);
    var shown = matchFilter === 'pendentes' ? pend : matchFilter === 'homologadas' ? done : matchFilter === 'minhas' ? mine : matchFilter === 'anuladas' ? nulas : list;
    function tab(id, label, n) {
      return '<button type="button" class="filtro' + (matchFilter === id ? ' ativo' : '') + '" data-action="filter" data-f="' + id + '" aria-pressed="' + (matchFilter === id) + '">' + label + ' <span>' + n + '</span></button>';
    }
    return '<header class="sec-cab">' +
        '<p class="kicker">Setor 01</p>' +
        '<h1 class="sec-titulo">Competições</h1>' +
        '<p class="sec-lede">Partidas de Commander. O vencedor é indicado na hora; a vitória só entra na conta quando a mesa inteira assina.</p>' +
      '</header>' +
      viewSalas() +
      '<div class="comp-grid">' +
        '<section class="comp-form" aria-labelledby="t-novo"><h2 id="t-novo" class="bloco-titulo">Registrar partida</h2>' +
          (state.members.length < 2 ? '<p class="vazio">É preciso que outro participante entre no Gabinete para registrar uma partida.</p>'
            : formOpen ? viewForm()
            : '<div class="novo-registro">' +
                '<p class="novo-registro-titulo">Nenhum expediente aberto</p>' +
                '<p>Jogaram uma mesa? Abra uma ficha nova para anotar participantes, comandantes, bracket e vencedor.</p>' +
                '<button type="button" class="btn btn-primary" data-action="form-open">+ Criar registro</button>' +
              '</div>') + '</section>' +
        '<section class="comp-lista" aria-labelledby="t-mesa">' +
          '<h2 id="t-mesa" class="bloco-titulo">Mesas registradas</h2>' +
          '<div class="filtros" role="group" aria-label="Filtrar partidas">' +
            tab('todas', 'Todas', list.length) + tab('pendentes', 'Aguardando', pend.length) + tab('minhas', 'Minhas pendências', mine.length) + tab('homologadas', 'Homologadas', done.length) + (nulas.length ? tab('anuladas', 'Anuladas', nulas.length) : '') +
          '</div>' +
          (shown.length ? shown.map(matchCard).join('') : '<p class="vazio">Nenhum expediente nesta gaveta.</p>') +
        '</section>' +
      '</div>';
  }

  function submitMatch() {
    var err = document.getElementById('form-erro');
    var ids = draft.seats.map(function (s) { return s.memberId; });
    var dup = ids.filter(function (id, i) { return ids.indexOf(id) !== i; });
    if (draft.seats.length < 2) { err.textContent = 'Uma mesa precisa de pelo menos dois jogadores.'; return; }
    if (dup.length) { err.textContent = member(dup[0]).name + ' aparece mais de uma vez na mesa.'; return; }
    if (draft.winnerIdx === null || !draft.seats[draft.winnerIdx]) { err.textContent = 'Indique quem venceu.'; return; }
    var players = [];
    for (var i = 0; i < draft.seats.length; i++) {
      var s = draft.seats[i], m = member(s.memberId);
      if (s.deckId === '__outro') {
        var name = s.other.trim();
        if (!name) { err.textContent = 'Informe o comandante de ' + m.name + '.'; return; }
        players.push({ memberId: m.id, commander: name, image: D.offlineCommander(name).image, deckId: null });
      } else {
        var d = m.decks.find(function (x) { return x.id === s.deckId; });
        if (!d) { err.textContent = 'Escolha o comandante de ' + m.name + '.'; return; }
        players.push({ memberId: m.id, commander: d.commander, image: d.image, deckId: d.id });
      }
    }
    if (!demo) {
      if (!ids.includes(state.currentId)) { err.textContent = 'Inclua sua conta entre os participantes.'; return; }
      var matchId = draft.requestId;
      return writeServer('create_match', {
        p_id: matchId, p_bracket: Number(draft.bracket), p_winner: draft.seats[draft.winnerIdx].memberId, p_room: draft.roomId || null,
        p_players: players.map(function (p) {
          return {
            memberId: p.memberId, commander: p.commander,
            image: p.image?.startsWith('https://cards.scryfall.io/') ? p.image : null
          };
        })
      }, function () {
        draft = null;
        formOpen = false;
        matchFilter = 'todas';
        render();
        toast('Partida registrada. Cada jogador precisa confirmar o resultado.');
        document.getElementById(matchId)?.scrollIntoView({ block: 'start' });
      }, err);
    }
    var match = {
      id: uid('p'), number: state.nextNumber++, createdAt: new Date().toISOString(), bracket: Number(draft.bracket),
      registeredBy: state.currentId, players: players, winnerId: draft.seats[draft.winnerIdx].memberId,
      confirmations: {}, countedAt: null, sample: false, roomId: draft.roomId || null
    };
    if (match.roomId) {
      var sala = room(match.roomId);
      if (!sala || sala.matchId || (sala.status !== 'aberta' && sala.status !== 'em_jogo')) { err.textContent = ERRORS.room_closed; state.nextNumber--; return; }
      sala.status = 'encerrada';
      sala.matchId = match.id;
    }
    state.matches.push(match);
    draft = null;
    formOpen = false;
    matchFilter = 'todas';
    save();
    render();
    toast('Expediente nº ' + pad(match.number) + ' protocolado. Agora cada participante precisa confirmar.');
    var el = document.getElementById(match.id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ----- Comunidade ----- */
  var memberQuery = '';
  function normalizar(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
  /* Filtra os cartões já desenhados, sem redesenhar a página, para o campo não perder o foco. */
  function applyMemberFilter() {
    var q = normalizar(memberQuery), shown = 0;
    document.querySelectorAll('.membro[data-busca]').forEach(function (el) {
      var ok = !q || el.dataset.busca.indexOf(q) !== -1;
      el.hidden = !ok;
      if (ok) shown++;
    });
    var info = document.getElementById('busca-info');
    if (!info) return;
    info.textContent = !q ? state.members.length + ' membros no arquivo.'
      : shown ? shown + (shown === 1 ? ' membro encontrado.' : ' membros encontrados.')
      : 'Nenhum membro com “' + memberQuery.trim() + '” no arquivo.';
    info.classList.toggle('busca-vazia', !!q && !shown);
  }
  function viewComunidade() {
    return '<header class="sec-cab">' +
        '<p class="kicker">Setor 02</p>' +
        '<h1 class="sec-titulo">Comunidade</h1>' +
        '<p class="sec-lede">' + (demo ? 'Avatares de exemplo da demonstração.' : 'Membros do servidor que já entraram no Gabinete.') + '</p>' +
      '</header>' +
      '<div class="busca" role="search">' +
        '<label for="member-search" class="busca-rotulo">Consultar o arquivo</label>' +
        '<div class="busca-campo">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"/></svg>' +
          '<input type="search" id="member-search" placeholder="Buscar membro pelo nome" autocomplete="off" spellcheck="false" value="' + esc(memberQuery) + '">' +
        '</div>' +
        '<p class="busca-info" id="busca-info" role="status" aria-live="polite"></p>' +
      '</div>' +
      '<div class="membros">' + state.members.map(function (m, idx) {
        var s = statsFor(m.id);
        return '<a class="membro" data-busca="' + esc(normalizar(m.name + ' ' + (m.handle || ''))) + '" href="#/perfil/' + esc(m.id) + '">' +
          '<div class="membro-banner" style="background:' + bannerCss(m.banner) + '"></div>' +
          '<img class="avatar avatar-md" src="' + esc(m.avatar) + '" alt="">' +
          '<div class="membro-info">' +
            '<span class="membro-ficha">Ficha nº ' + pad(idx + 1) + '</span>' +
            '<h2>' + esc(m.name) + (m.id === state.currentId ? ' <span class="voce">você</span>' : '') + '</h2>' +
            (demo ? '<p class="handle">@' + esc(m.handle) + ' · ' + esc(m.role) + '</p>' : '') +
            '<p class="membro-stats"><span><b>' + s.wins + '</b> vitórias</span><span><b>' + s.decks + '</b> mazos</span><span><b>' + s.played + '</b> partidas</span></p>' +
          '</div>' +
        '</a>';
      }).join('') + '</div>';
  }

  var bannerPickerOpen = false;
  function viewPerfil(id) {
    var m = member(id);
    if (!m) return '<section class="sec-cab"><h1 class="sec-titulo">Perfil não encontrado</h1><p><a href="#/comunidade">Voltar à comunidade</a></p></section>';
    var s = statsFor(m.id);
    var own = m.id === state.currentId;
    var banners = own && bannerPickerOpen
      ? '<div class="banner-picker" role="radiogroup" aria-label="Escolher banner">' + D.BANNERS.map(function (b) {
          return '<button type="button" role="radio" aria-checked="' + (m.banner === b.id) + '" class="banner-op' + (m.banner === b.id ? ' ativo' : '') + '" data-action="banner" data-b="' + b.id + '">' +
            '<span class="banner-amostra" style="background:' + b.css + '"></span><span>' + esc(b.label) + '</span></button>';
        }).join('') + '</div>'
      : '';
    var achievements = ACHIEVEMENTS.map(function (a) {
      var got = a.test(s);
      return '<li class="conquista' + (got ? ' ganha' : '') + '"><span class="conquista-icone" aria-hidden="true">' + a.icon + '</span>' +
        '<span><b>' + esc(a.title) + '</b><small>' + esc(a.desc) + '</small></span>' +
        '<span class="conquista-estado">' + (got ? 'Concedida' : 'Bloqueada') + '</span></li>';
    }).join('');
    var decks = m.decks.map(function (d) { return deckCard(m, d, own); }).join('') +
      (own ? '<button type="button" class="deck deck-novo" data-action="deck-new"><span class="deck-novo-mais" aria-hidden="true">+</span><span>Novo espaço de mazo</span></button>' : '');
    return '<article class="perfil">' +
      '<span class="perfil-aba" aria-hidden="true">Dossiê nº ' + pad(state.members.indexOf(m) + 1) + '</span>' +
      '<span class="clipe" aria-hidden="true">' + CLIPE + '</span>' +
      '<div class="perfil-banner rasgado" style="background:' + bannerCss(m.banner) + '">' +
        (own ? '<button type="button" class="btn btn-sm btn-banner" data-action="banner-toggle" aria-expanded="' + bannerPickerOpen + '">' + (bannerPickerOpen ? 'Fechar' : 'Trocar banner') + '</button>' : '') +
      '</div>' +
      '<div class="perfil-cab">' +
        '<img class="avatar avatar-lg" src="' + esc(m.avatar) + '" alt="Avatar de ' + esc(m.name) + '">' +
        '<div class="perfil-id">' +
          '<p class="dossie-rotulo">Arquivo do Gabinete · uso interno</p>' +
          '<h1>' + esc(m.name) + '</h1>' +
          (demo ? '<p class="handle">@' + esc(m.handle) + ' · ' + esc(m.role) + '</p>' : '') +
        '</div>' +
        '<dl class="perfil-stats">' +
          '<div><dt>Vitórias confirmadas</dt><dd>' + s.wins + '</dd></div>' +
          '<div><dt>Partidas</dt><dd>' + s.played + '</dd></div>' +
          '<div><dt>Pendências</dt><dd>' + s.pending + '</dd></div>' +
          '<div class="stat-moedas"><dt>Moedas</dt><dd>' + coins(m.id) + '</dd></div>' +
        '</dl>' +
      '</div>' +
      banners +
      (own || !demo ? '' : '<p class="aviso-edicao">Para editar este perfil, troque a identidade de teste. <button type="button" class="btn btn-link btn-sm" data-action="as" data-member="' + esc(m.id) + '">Testar como ' + esc(m.name) + '</button></p>') +
      '<section aria-labelledby="t-vitrine">' +
        '<h2 id="t-vitrine" class="bloco-titulo">Vitrine de mazos</h2>' +
        '<div class="vitrine">' + (decks || '<p class="vazio">Nenhum mazo arquivado.</p>') + '</div>' +
      '</section>' +
      (own ? viewExtrato(m.id) : '') +
      '<section aria-labelledby="t-conq">' +
        '<h2 id="t-conq" class="bloco-titulo">Conquistas</h2>' +
        '<ul class="conquistas">' + achievements + '</ul>' +
      '</section>' +
    '</article>';
  }

  function viewExtrato(id) {
    var rows = state.ledger.filter(function (l) { return l.memberId === id; }).sort(byDate('createdAt', true)).slice(0, 12);
    return '<section aria-labelledby="t-extrato">' +
      '<h2 id="t-extrato" class="bloco-titulo">Extrato de moedas</h2>' +
      '<div class="extrato">' +
        '<p class="extrato-saldo">Saldo atual: <b>' + coins(id) + '</b> moedas</p>' +
        (rows.length ? '<table class="extrato-tabela"><thead><tr><th scope="col">Data</th><th scope="col">Movimento</th><th scope="col" class="rank-num">Moedas</th></tr></thead><tbody>' +
          rows.map(function (l) {
            var sala = l.ref && room(l.ref);
            return '<tr><td>' + esc(fmtDate(l.createdAt)) + '</td><td>' + esc(REASONS[l.reason] || l.reason) + (sala ? ' · ' + esc(sala.title) : '') + '</td>' +
              '<td class="rank-num ' + (l.delta > 0 ? 'credito' : 'debito') + '">' + (l.delta > 0 ? '+' : '−') + Math.abs(l.delta) + '</td></tr>';
          }).join('') + '</tbody></table>' : '<p class="vazio-papel">Sem movimentos.</p>') +
      '</div>' +
    '</section>';
  }

  function deckCard(m, d, own) {
    var img = safeImage(d.image);
    var link = validateMoxfield(d.moxfield);
    var hasLink = link.ok && link.url;
    var art = '<img src="' + esc(img) + '" alt="' + esc(hasLink ? 'Abrir o mazo ' + d.name + ' no Moxfield (nova aba)' : 'Arte de ' + d.commander) + '" loading="lazy">';
    var media = hasLink
      ? '<a class="deck-arte" href="' + esc(link.url) + '" target="_blank" rel="noopener noreferrer">' + art + '<span class="deck-abrir">Abrir no Moxfield ↗</span></a>'
      : '<div class="deck-arte">' + art + '<span class="deck-abrir deck-sem">Sem link do Moxfield</span></div>';
    return '<div class="deck">' + media +
      '<div class="deck-info">' +
        '<h3>' + esc(d.name) + '</h3>' +
        '<p>' + esc(d.commander) + '</p>' +
        '<p class="deck-tags">' + (d.source === 'scryfall' ? '<span class="tag tag-src">Arte: Scryfall</span>' : '<span class="tag tag-ex">Exemplo</span>') + '</p>' +
        (own ? '<div class="deck-acoes"><button type="button" class="btn btn-link btn-sm" data-action="deck-edit" data-d="' + esc(d.id) + '">Editar espaço</button>' +
          '<button type="button" class="btn btn-link btn-sm btn-perigo" data-action="deck-del" data-d="' + esc(d.id) + '">Remover</button></div>' : '') +
      '</div></div>';
  }

  /* ---------- Editor de mazo (diálogo) ---------- */
  var editor = null;
  var searchCtl = null, searchTimer = null;
  function openEditor(deckId) {
    var m = me();
    var d = deckId ? m.decks.find(function (x) { return x.id === deckId; }) : null;
    editor = {
      deckId: d ? d.id : null,
      name: d ? d.name : '',
      commander: d ? { name: d.commander, image: d.image, source: d.source } : null,
      moxfield: d ? d.moxfield : '',
      results: [], status: '', query: ''
    };
    var dlg = document.getElementById('deck-dialog');
    renderEditor();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    var first = dlg.querySelector('#ed-name');
    if (first) first.focus();
  }
  function closeEditor() {
    var dlg = document.getElementById('deck-dialog');
    clearTimeout(searchTimer);
    if (searchCtl) searchCtl.abort();
    if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
    editor = null;
  }
  function renderEditor() {
    var dlg = document.getElementById('deck-dialog');
    var c = editor.commander;
    var mv = validateMoxfield(editor.moxfield);
    dlg.innerHTML = '<form method="dialog" class="editor" id="deck-form" novalidate>' +
      '<header class="ficha-cab"><span class="ficha-num">' + (editor.deckId ? 'Editar espaço de mazo' : 'Novo espaço de mazo') + '</span>' +
        '<button type="button" class="fechar" data-action="ed-close" aria-label="Fechar">×</button></header>' +
      '<div class="editor-corpo">' +
        '<label class="campo"><span>Nome do mazo</span><input id="ed-name" type="text" maxlength="60" value="' + esc(editor.name) + '" placeholder="Ex.: Protocolo Infinito"></label>' +
        '<div class="campo"><span id="ed-cmd-l">Comandante</span>' +
          (c ? '<div class="cmd-escolhido"><img src="' + esc(safeImage(c.image)) + '" alt=""><div><b>' + esc(c.name) + '</b><small>' + (c.source === 'scryfall' ? 'Arte do Scryfall' : 'Exemplo · arte provisória local') + '</small></div></div>' : '<p class="nota-demo">Nenhum comandante escolhido.</p>') +
          '<input id="ed-search" type="search" autocomplete="off" aria-labelledby="ed-cmd-l" placeholder="Buscar comandante no Scryfall (mín. 3 letras)" value="' + esc(editor.query) + '">' +
          '<p class="ed-status" id="ed-status" aria-live="polite">' + esc(editor.status) + '</p>' +
          '<div class="resultados" id="ed-results">' + resultsHtml() + '</div>' +
          '<details class="offline"' + (/não respondeu/.test(editor.status) ? ' open' : '') + '><summary>Exemplos offline (funcionam sem Scryfall)</summary><div class="offline-lista">' +
            D.OFFLINE_COMMANDERS.map(function (o, i) { return '<button type="button" class="chip" data-action="ed-offline" data-i="' + i + '">' + esc(o.name) + '</button>'; }).join('') +
            (editor.query.trim().length >= 2 ? '<button type="button" class="chip chip-alt" data-action="ed-typed">Usar “' + esc(editor.query.trim()) + '” sem arte do Scryfall</button>' : '') +
          '</div></details>' +
        '</div>' +
        '<label class="campo"><span>Link do mazo no Moxfield (opcional)</span><input id="ed-mox" type="url" inputmode="url" value="' + esc(editor.moxfield) + '" placeholder="https://moxfield.com/decks/…" aria-describedby="ed-mox-msg"></label>' +
        '<p id="ed-mox-msg" class="' + (mv.ok ? 'ok-msg' : 'erro-msg') + '">' + (mv.ok ? (mv.url ? 'Link válido: ' + esc(mv.url) : 'Sem link: a imagem não abrirá nada.') : esc(mv.msg)) + '</p>' +
        '<p class="form-erro" id="ed-erro" role="alert"></p>' +
        '<div class="editor-acoes"><button type="button" class="btn btn-ghost-dark" data-action="ed-close">Cancelar</button><button type="submit" class="btn btn-primary">Arquivar mazo</button></div>' +
      '</div></form>';
  }
  function resultsHtml() {
    return editor.results.map(function (r, i) {
      return '<button type="button" class="resultado" data-action="ed-pick" data-i="' + i + '"><img src="' + esc(r.image) + '" alt="" loading="lazy"><span>' + esc(r.name) + '</span></button>';
    }).join('');
  }
  function updateEditorLive() {
    var st = document.getElementById('ed-status'); if (st) st.textContent = editor.status;
    var rs = document.getElementById('ed-results'); if (rs) rs.innerHTML = resultsHtml();
  }
  function scryfallSearch(q) {
    if (searchCtl) searchCtl.abort();
    searchCtl = new AbortController();
    var ctl = searchCtl;
    var timeout = setTimeout(function () { ctl.abort(); }, 8000);
    editor.status = 'Buscando no Scryfall…';
    updateEditorLive();
    var url = 'https://api.scryfall.com/cards/search?order=edhrec&unique=cards&q=' + encodeURIComponent(q + ' is:commander');
    fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (r.status === 404) return { data: [] };
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (json) {
        clearTimeout(timeout);
        if (!editor) return;
        editor.results = (json.data || []).slice(0, 8).map(function (card) {
          var uris = card.image_uris || (card.card_faces && card.card_faces[0] && card.card_faces[0].image_uris) || {};
          return { name: card.name, image: safeImage(uris.art_crop || uris.normal || ''), source: 'scryfall' };
        }).filter(function (r) { return r.image; });
        editor.status = editor.results.length ? 'Escolha um comandante:' : 'Nenhum comandante encontrado com esse nome.';
        updateEditorLive();
      })
      .catch(function (e) {
        clearTimeout(timeout);
        if (!editor || (e.name === 'AbortError' && ctl !== searchCtl)) return;
        editor.results = [];
        editor.status = 'O Scryfall não respondeu. Use um exemplo offline abaixo ou tente de novo.';
        renderEditorKeepSearch();
      });
  }
  function renderEditorKeepSearch() {
    var dlg = document.getElementById('deck-dialog');
    var name = dlg.querySelector('#ed-name'); if (name) editor.name = name.value;
    var mox = dlg.querySelector('#ed-mox'); if (mox) editor.moxfield = mox.value;
    var active = document.activeElement && document.activeElement.id;
    renderEditor();
    if (active) { var el = document.getElementById(active); if (el) el.focus(); }
  }
  function saveEditor() {
    var dlg = document.getElementById('deck-dialog');
    editor.name = dlg.querySelector('#ed-name').value.trim();
    editor.moxfield = dlg.querySelector('#ed-mox').value;
    var err = dlg.querySelector('#ed-erro');
    var mv = validateMoxfield(editor.moxfield);
    if (!editor.name) { err.textContent = 'Dê um nome ao mazo.'; return; }
    if (!editor.commander) { err.textContent = 'Escolha um comandante (Scryfall ou exemplo offline).'; return; }
    if (!mv.ok) { err.textContent = mv.msg; return; }
    if (!demo) {
      editor.requestId ||= editor.deckId || crypto.randomUUID();
      var image = editor.commander.image;
      return writeServer('save_deck', {
        p_id: editor.requestId, p_name: editor.name, p_commander: editor.commander.name,
        p_image: image?.startsWith('https://cards.scryfall.io/') ? image : null, p_moxfield: mv.url
      }, function () {
        closeEditor();
        render();
        toast('Mazo arquivado na vitrine.');
      }, err);
    }
    var m = me();
    var data = { name: editor.name, commander: editor.commander.name, image: safeImage(editor.commander.image) || D.offlineCommander(editor.commander.name).image, source: editor.commander.source, moxfield: mv.url };
    if (editor.deckId) {
      var d = m.decks.find(function (x) { return x.id === editor.deckId; });
      if (d) Object.assign(d, data);
    } else {
      m.decks.push(Object.assign({ id: uid('d') }, data));
    }
    save();
    closeEditor();
    render();
    toast('Mazo arquivado na vitrine.');
  }

  /* ---------- Roteamento ---------- */
  function parseRoute() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    var arg = null;
    try { if (parts[1]) arg = decodeURIComponent(parts[1]); } catch {}
    return { page: parts[0] || 'inicio', arg: arg };
  }
  function render() {
    var r = parseRoute();
    if (!state) { renderGuest(r); return; }
    var html, nav = r.page;
    if (r.page === 'competicoes') html = viewCompeticoes();
    else if (r.page === 'comunidade') html = viewComunidade();
    else if (r.page === 'perfil') { html = viewPerfil(r.arg); nav = 'comunidade'; }
    else { html = viewHome(); nav = 'inicio'; }
    app.innerHTML = html;
    /* "Indeferido" cai no cartaz uma vez por sessão, quando o cartaz entra na tela
       (a agenda vem antes dele na portada). */
    if (nav === 'inicio') carimboDoCartaz(app.querySelector('.stamp-hero'));
    if (r.page === 'comunidade') applyMemberFilter();
    if (popOpen) document.getElementById('perfil-pop').innerHTML = popHtml();
    var chip = document.getElementById('identity-coins');
    if (chip) { chip.hidden = false; chip.querySelector('b').textContent = coins(state.currentId); }
    document.body.dataset.page = nav;
    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var titles = { inicio: 'Gabinete de Decisões Ruins', competicoes: 'Competições · Gabinete', comunidade: 'Comunidade · Gabinete' };
    document.title = r.page === 'perfil' && member(r.arg) ? member(r.arg).name + ' · Gabinete' : (titles[nav] || titles.inicio);
  }
  function renderGuest(r) {
    var c0 = document.getElementById('identity-coins'); if (c0) c0.hidden = true;
    var home = r.page === 'inicio' || !['competicoes', 'comunidade', 'perfil'].includes(r.page);
    var nav = home ? 'inicio' : (r.page === 'perfil' ? 'comunidade' : r.page);
    if (!home) gateMessage = authBusy ? 'Verificando o acesso…' : (guestNotice || authMessages.login_required);
    app.innerHTML = home ? viewGuestHome() : viewGate();
    if (home) carimboDoCartaz(app.querySelector('.stamp-hero'));
    renderIdentity();
    document.body.dataset.page = nav;
    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = 'Gabinete de Decisões Ruins';
  }
  var DESTINO_KEY = 'gdr-destino-login';
  var lastPage = null;
  var pendingJump = false;
  /* Fecha o popup ao clicar fora dele ou com Esc. */
  document.addEventListener('mousedown', function (e) {
    if (popOpen && !e.target.closest('#perfil-pop') && !e.target.closest('.perfil-btn')) closePop(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && popOpen) closePop(true);
  });
  window.addEventListener('hashchange', function () {
    var p = parseRoute();
    if (p.page !== 'perfil') bannerPickerOpen = false;
    closePop(false);
    if (p.page === 'competicoes' && pendingJump) { matchFilter = 'minhas'; pendingJump = false; }
    if (p.page !== 'competicoes') { draft = null; formOpen = false; roomFormOpen = false; }
    if (p.page !== 'inicio') { eventFormOpen = false; agendaDay = null; feedLimit = 12; }
    render();
    if (p.page !== lastPage || p.page === 'perfil') window.scrollTo(0, 0);
    lastPage = p.page;
  });

  /* ---------- Eventos ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-action]');
    if (!b) return;
    var a = b.dataset.action;
    if (a === 'login') {
      if (authBusy || !backend.configured) return;
      authBusy = true;
      try { sessionStorage.setItem(DESTINO_KEY, location.hash); } catch (err) { /* sem armazenamento: volta para o início */ }
      render();
      backend.login().catch(showGate);
      return;
    }
    if (a === 'logout') {
      showGate(new Error('session_required'));
      backend.logout().catch(function () {});
      return;
    }
    if (!state) return;
    if (a === 'refresh') {
      if (writeBusy || b.classList.contains('carregando')) return;
      b.classList.add('carregando');
      b.setAttribute('aria-busy', 'true');
      refreshServer().then(function (ok) {
        if (ok) toast('Dados atualizados.');
      }).catch(function (error) {
        if (error.message === 'membership_required' || error.code === 'PGRST301') showGate(error);
        else toast('Não foi possível atualizar os dados.');
      }).finally(function () {
        b.classList.remove('carregando');
        b.removeAttribute('aria-busy');
      });
      return;
    }
    if (a === 'confirm') {
      confirmMatch(b.dataset.match, b.dataset.member);
      if (demo) { render(); document.getElementById(b.dataset.match)?.scrollIntoView({ block: 'nearest' }); }
    }
    else if (a === 'as') setIdentity(b.dataset.member);
    else if (a === 'filter') { matchFilter = b.dataset.f; render(); }
    else if (a === 'agenda-day') { agendaDay = b.dataset.d && b.dataset.d !== agendaDay ? b.dataset.d : null; if (agendaDay) delete keep.evDate; render(); }
    else if (a === 'agenda-mes') { agendaMonth = new Date(agendaMonth.getFullYear(), agendaMonth.getMonth() + Number(b.dataset.delta), 1); render(); document.querySelector('[data-action="agenda-mes"][data-delta="' + b.dataset.delta + '"]')?.focus(); }
    else if (a === 'event-open') { eventFormOpen = true; render(); document.querySelector('#event-form input')?.focus(); }
    else if (a === 'event-cancel') { eventFormOpen = false; clearKeep('ev'); render(); }
    else if (a === 'event-del') {
      var ev = state.events.find(function (x) { return x.id === b.dataset.id; });
      if (ev && window.confirm('Remover “' + ev.title + '” da agenda?')) act('delete_event', { p_id: ev.id }, function () { toast('Evento removido.'); });
    }
    else if (a === 'post-del') {
      if (window.confirm('Apagar este recado do mural?')) act('delete_post', { p_id: b.dataset.id }, function () { toast('Recado apagado.'); });
    }
    else if (a === 'feed-more') { feedLimit += 12; render(); }
    else if (a === 'room-form-open') { roomFormOpen = true; render(); document.querySelector('#room-form input')?.focus(); }
    else if (a === 'room-form-cancel') { roomFormOpen = false; clearKeep('rm'); render(); }
    else if (a === 'room-join') act('join_room', { p_id: b.dataset.id }, function () { toast('Você entrou na sala.'); });
    else if (a === 'room-leave') act('leave_room', { p_id: b.dataset.id }, function () { toast('Você saiu da sala. Apostas envolvendo você foram devolvidas.'); });
    else if (a === 'room-start') {
      if (window.confirm('Começar a partida? As apostas desta sala serão fechadas.')) act('start_room', { p_id: b.dataset.id }, function () { toast('Partida começou. Apostas fechadas.'); });
    }
    else if (a === 'room-cancel') {
      if (window.confirm('Cancelar a sala? Todas as apostas serão devolvidas.')) act('cancel_room', { p_id: b.dataset.id }, function () { toast('Sala cancelada e apostas devolvidas.'); });
    }
    else if (a === 'bet-withdraw') act('withdraw_bet', { p_room: b.dataset.id }, function () { toast('Aposta retirada. As moedas voltaram ao seu saldo.'); });
    else if (a === 'room-result') {
      var rr = room(b.dataset.id);
      if (rr) {
        draft = newDraftFromRoom(rr);
        formOpen = true;
        render();
        var mf = document.getElementById('match-form');
        if (mf) { mf.scrollIntoView({ block: 'start' }); mf.querySelector('select')?.focus(); }
      }
    }
    else if (a === 'match-cancel') {
      var cm = state.matches.find(function (x) { return x.id === b.dataset.id; });
      if (cm && window.confirm('Anular o expediente nº ' + pad(cm.number) + '?\n\nA partida deixa de valer para todos.' +
        (cm.roomId ? ' Quem já assinou recebe a aposta de volta; quem não assinou perde o que apostou.' : '') + ' Isso não pode ser desfeito.')) {
        act('cancel_match', { p_id: cm.id }, function () { toast('Expediente nº ' + pad(cm.number) + ' anulado.'); });
      }
    }
    else if (a === 'perfil-pop') { togglePop(); }
    else if (a === 'pop-close') { closePop(true); }
    else if (a === 'pop-pendencias') { pendingJump = true; if (location.hash === '#/competicoes') { matchFilter = 'minhas'; pendingJump = false; closePop(false); render(); } }
    else if (a === 'goto-match') { e.preventDefault(); matchFilter = 'todas'; render(); document.getElementById(b.dataset.id)?.scrollIntoView({ block: 'start' }); }
    else if (a === 'form-open') {
      formOpen = true;
      render();
      var f = document.getElementById('match-form');
      if (f) { f.scrollIntoView({ block: 'nearest' }); f.querySelector('select')?.focus(); }
    }
    else if (a === 'form-cancel') {
      formOpen = false;
      draft = null;
      render();
      document.querySelector('[data-action="form-open"]')?.focus();
    }
    else if (a === 'seat-add') { var used = draft.seats.map(function (s) { return s.memberId; }); var free = state.members.find(function (m) { return used.indexOf(m.id) === -1; }); draft.seats.push(seatDraft((free || state.members[0]).id)); render(); }
    else if (a === 'seat-remove') { var i = Number(b.dataset.i); draft.seats.splice(i, 1); if (draft.winnerIdx === i) draft.winnerIdx = null; else if (draft.winnerIdx > i) draft.winnerIdx--; render(); }
    else if (a === 'banner-toggle') { bannerPickerOpen = !bannerPickerOpen; render(); }
    else if (a === 'banner') {
      if (demo) { me().banner = b.dataset.b; save(); render(); toast('Banner atualizado.'); }
      else writeServer('set_banner', { p_banner: b.dataset.b }, function () { toast('Banner atualizado.'); });
    }
    else if (a === 'deck-new') openEditor(null);
    else if (a === 'deck-edit') openEditor(b.dataset.d);
    else if (a === 'deck-del') {
      var m = me(), d = m.decks.find(function (x) { return x.id === b.dataset.d; });
      if (d && window.confirm('Remover o mazo “' + d.name + '” da vitrine? (Partidas já registradas não mudam.)')) {
        if (demo) { m.decks = m.decks.filter(function (x) { return x !== d; }); save(); render(); }
        else writeServer('delete_deck', { p_id: d.id }, function () { toast('Mazo removido.'); });
      }
    }
    else if (a === 'ed-close') closeEditor();
    else if (a === 'ed-pick') { editor.commander = editor.results[Number(b.dataset.i)]; renderEditorKeepSearch(); }
    else if (a === 'ed-offline') { editor.commander = D.offlineCommander(D.OFFLINE_COMMANDERS[Number(b.dataset.i)].name); renderEditorKeepSearch(); }
    else if (a === 'ed-typed') { editor.commander = D.offlineCommander(editor.query.trim()); renderEditorKeepSearch(); }
    else if (a === 'reset' && demo) {
      if (window.confirm('Restaurar os dados de exemplo? Suas partidas e mazos da demonstração serão apagados deste navegador.')) {
        state = D.seed(); draft = null; formOpen = false; roomFormOpen = false; eventFormOpen = false; keep = {}; save(); renderIdentity(); render(); toast('Dados de exemplo restaurados.');
      }
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'identity') { setIdentity(t.value); return; }
    if (t.dataset && t.dataset.keep) { keep[t.dataset.keep] = t.value; return; }
    var k = t.dataset && t.dataset.draft;
    if (!k || !draft) return;
    var i = Number(t.dataset.i);
    if (k === 'bracket') draft.bracket = Number(t.value);
    else if (k === 'member') { draft.seats[i] = seatDraft(t.value); render(); }
    else if (k === 'deck') { draft.seats[i].deckId = t.value; render(); }
    else if (k === 'winner') draft.winnerIdx = i;
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.draft === 'other' && draft) { draft.seats[Number(t.dataset.i)].other = t.value; return; }
    if (t.id === 'member-search') { memberQuery = t.value; applyMemberFilter(); return; }
    if (t.dataset && t.dataset.keep) {
      keep[t.dataset.keep] = t.value;
      if (t.id === 'post-text') { var pc = document.getElementById('post-count'); if (pc) pc.textContent = t.value.length + '/280'; }
      return;
    }
    if (!editor) return;
    if (t.id === 'ed-search') {
      editor.query = t.value;
      clearTimeout(searchTimer);
      var q = t.value.trim();
      if (q.length < 3) { if (searchCtl) searchCtl.abort(); editor.results = []; editor.status = ''; updateEditorLive(); return; }
      searchTimer = setTimeout(function () { scryfallSearch(q); }, 400);
    } else if (t.id === 'ed-mox') {
      editor.moxfield = t.value;
      var mv = validateMoxfield(t.value), msg = document.getElementById('ed-mox-msg');
      msg.className = mv.ok ? 'ok-msg' : 'erro-msg';
      msg.textContent = mv.ok ? (mv.url ? 'Link válido: ' + mv.url : 'Sem link: a imagem não abrirá nada.') : mv.msg;
    } else if (t.id === 'ed-name') editor.name = t.value;
  });

  document.addEventListener('submit', function (e) {
    if (!state) return;
    if (e.target.id === 'match-form') { e.preventDefault(); submitMatch(); }
    else if (e.target.id === 'deck-form') { e.preventDefault(); saveEditor(); }
    else if (e.target.id === 'event-form') { e.preventDefault(); submitEvent(); }
    else if (e.target.id === 'post-form') { e.preventDefault(); submitPost(); }
    else if (e.target.id === 'room-form') { e.preventDefault(); submitRoom(); }
    else if (e.target.classList.contains('aposta-form')) { e.preventDefault(); submitBet(e.target); }
  });

  document.getElementById('deck-dialog').addEventListener('close', function () { editor = null; });

  /* ---------- Início ---------- */
  document.querySelector('.faixa-demo').hidden = !demo;
  document.querySelector('[data-action="reset"]').hidden = !demo;
  renderIdentity();
  renderStorageNote();
  lastPage = parseRoute().page;
  render();

  if (demo) {
    window.__gabinete = { state: function () { return state; }, statsFor: statsFor, validateMoxfield: validateMoxfield };
  } else {
    backend.initialState().then(function (snapshot) {
      authBusy = false;
      var destino = null;
      try { destino = sessionStorage.getItem(DESTINO_KEY); sessionStorage.removeItem(DESTINO_KEY); } catch (err) { /* nada */ }
      if (destino && destino !== location.hash && /^#\/[\w%\/-]*$/.test(destino)) history.replaceState(null, '', location.pathname + destino);
      useServerState(snapshot);
    }).catch(showGate);
    window.addEventListener('focus', function () {
      if (state && !writeBusy && !draft && !editor && !eventFormOpen && !roomFormOpen && !keep.postText) {
        refreshServer().catch(function (error) {
          if (error.message === 'membership_required' || error.code === 'PGRST301') showGate(error);
        });
      }
    });
  }
})();
