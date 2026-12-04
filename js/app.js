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
        if (s && s.version === 1 && Array.isArray(s.members) && Array.isArray(s.matches)) return s;
      }
    } catch (e) { storageOk = false; }
    return D.seed();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); storageOk = true; }
    catch (e) { storageOk = false; }
    renderStorageNote();
  }
  var state = demo ? load() : null;
  var gateMessage = 'Verificando o acesso…';
  var authBusy = !demo;
  var writeBusy = false;
  var authGeneration = 0;
  var expiryTimer;

  var authMessages = {
    session_required: 'Entre com sua conta do Discord para acessar a comunidade.',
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
      esc(backend.configured ? gateMessage : authMessages.not_configured) + '</p>' + actions + '</section>';
  }

  function showGate(error) {
    authGeneration += 1;
    authBusy = false;
    clearTimeout(expiryTimer);
    state = null;
    draft = null;
    closeEditor();
    gateMessage = authMessages[error?.message] || 'Não foi possível verificar o acesso agora. Tente novamente.';
    document.title = 'Gabinete de Decisões Ruins';
    renderIdentity();
    renderStorageNote();
    render();
  }

  function useServerState(snapshot) {
    state = snapshot;
    state.members.forEach(function (m) {
      m.decks.forEach(function (d) {
        if (!d.image) d.image = D.offlineCommander(d.commander).image;
      });
    });
    clearTimeout(expiryTimer);
    expiryTimer = setTimeout(function () {
      showGate(new Error('membership_required'));
    }, Math.max(0, Date.parse(state.expiresAt) - Date.now()));
    renderIdentity();
    renderStorageNote();
    render();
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
      else if (formError?.isConnected) formError.textContent = 'Não foi possível salvar a alteração. Confira os dados e tente novamente.';
      else toast('Não foi possível salvar a alteração. Atualize a página e tente novamente.');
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

  /* Confirma uma única vez por participante. A vitória é contabilizada uma única vez,
     quando o último participante confirma (countedAt é gravado e nunca reescrito). */
  function confirmMatch(matchId, memberId) {
    if (!demo) {
      return writeServer('confirm_match', { p_id: matchId }, function () {
        var latest = state.matches.find(function (m) { return m.id === matchId; });
        toast(latest?.countedAt ? 'Vitória homologada.' : 'Assinatura registrada.');
        document.getElementById(matchId)?.scrollIntoView({ block: 'nearest' });
      });
    }
    var match = state.matches.find(function (m) { return m.id === matchId; });
    if (!match) return;
    if (!match.players.some(function (p) { return p.memberId === memberId; })) return;
    if (match.confirmations[memberId]) return;
    match.confirmations[memberId] = true;
    if (!match.countedAt && confirmedCount(match) === match.players.length) {
      match.countedAt = new Date().toISOString();
      toast('Expediente nº ' + pad(match.number) + ' homologado. Vitória de ' + member(match.winnerId).name + ' contabilizada.');
    } else {
      toast('Assinatura registrada. Faltam ' + (match.players.length - confirmedCount(match)) + '.');
    }
    save();
  }

  /* Vitórias derivadas das partidas homologadas: cada partida conta no máximo uma vez. */
  function statsFor(id) {
    var played = 0, wins = 0, signed = 0, pending = 0;
    state.matches.forEach(function (m) {
      if (!m.players.some(function (p) { return p.memberId === id; })) return;
      if (isCounted(m)) played++;
      if (m.confirmations[id]) signed++; else pending++;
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

  /* ---------- Cabeçalho: identidade de teste ---------- */
  function renderIdentity() {
    document.querySelector('.nav').hidden = !state;
    document.querySelector('.identidade').hidden = !state;
    document.getElementById('identity-test').hidden = !demo;
    document.querySelector('[data-action="refresh"]').hidden = demo || !state;
    document.querySelector('[data-action="logout"]').hidden = demo || !state;
    document.getElementById('identity-name').hidden = demo || !state;
    if (!state) return;
    if (!demo) {
      document.getElementById('identity-name').textContent = me().name;
      document.getElementById('identity-avatar').src = me().avatar;
      return;
    }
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
  function viewHome() {
    var pending = state.matches.filter(function (m) { return !isCounted(m); }).length;
    var done = state.matches.length - pending;
    var mine = statsFor(state.currentId).pending;
    return '' +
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
      '<section class="ordem" aria-label="Ordem do dia">' +
        '<div class="ordem-item"><strong>' + done + '</strong><span>partidas homologadas</span></div>' +
        '<div class="ordem-item"><strong>' + pending + '</strong><span>aguardando assinaturas</span></div>' +
        '<div class="ordem-item"><strong>' + state.members.length + '</strong><span>' + (demo ? 'membros fictícios' : 'membros cadastrados') + '</span></div>' +
        '<div class="ordem-item' + (mine ? ' ordem-alert' : '') + '"><strong>' + mine + '</strong><span>pendências de ' + esc(me().name) + '</span></div>' +
      '</section>' +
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

  /* ----- Competições ----- */
  var draft = null;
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
    if (!confirmed && (isMe || demo)) {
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
    return '<div class="pilha"><article class="ficha perfurado' + (counted ? ' ficha-ok' : '') + '" id="' + esc(match.id) + '">' +
      '<header class="ficha-cab">' +
        '<span class="ficha-num">Expediente nº ' + pad(match.number) + '</span>' +
        '<span class="ficha-meta">' + esc(fmtDate(match.createdAt)) + ' · ' + esc(bracketLabel(match.bracket)) + (match.sample ? ' · <em>exemplo</em>' : '') + '</span>' +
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
          (counted
            ? '<p><strong>Resultado homologado.</strong> Vitória de ' + esc(winner ? winner.name : '?') + ' contabilizada em ' + esc(fmtDate(match.countedAt)) + '.</p>'
            : '<p><strong>Vencedor indicado: ' + esc(winner ? winner.name : '?') + '.</strong> A vitória ainda não conta. Faltam: ' + esc(missing.join(', ')) + '.</p>') +
          '<p class="ficha-reg">Registrado por ' + esc(reg ? reg.name : '—') + '</p>' +
        '</div>' +
        (counted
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
        '<label class="campo"><span>Participante</span><select data-draft="member" data-i="' + i + '">' + memberOpts + '</select></label>' +
        '<label class="campo"><span>Comandante</span><select data-draft="deck" data-i="' + i + '">' + commanderOptions(s) + '</select></label>' +
        (s.deckId === '__outro'
          ? '<label class="campo"><span>Nome do comandante</span><input type="text" maxlength="80" data-draft="other" data-i="' + i + '" value="' + esc(s.other) + '" placeholder="Ex.: Kenrith, the Returned King"></label>'
          : '') +
        '<label class="campo-radio"><input type="radio" name="winner" aria-label="Jogador ' + (i + 1) + ' venceu" data-draft="winner" data-i="' + i + '"' + (draft.winnerIdx === i ? ' checked' : '') + '> <span>Venceu</span></label>' +
        (draft.seats.length > 2 ? '<button type="button" class="btn btn-link btn-sm" data-action="seat-remove" data-i="' + i + '" aria-label="Remover jogador ' + (i + 1) + '">Remover</button>' : '') +
      '</fieldset>';
    }).join('');
    var bracketOpts = D.BRACKETS.map(function (b) {
      return '<option value="' + b.id + '"' + (Number(draft.bracket) === b.id ? ' selected' : '') + '>' + esc(b.label) + '</option>';
    }).join('');
    return '<div class="pilha"><form class="ficha ficha-form perfurado" id="match-form" novalidate>' +
      '<header class="ficha-cab"><span class="ficha-num">Novo expediente' + (demo ? ' · nº ' + pad(state.nextNumber) : '') + '</span><span class="ficha-meta">Registrado por ' + esc(me().name) + '</span></header>' +
      '<div class="form-corpo">' +
        '<label class="campo campo-bracket"><span>Bracket da mesa</span><select data-draft="bracket">' + bracketOpts + '</select></label>' +
        rows +
        '<div class="form-acoes">' +
          (draft.seats.length < Math.min(6, state.members.length) ? '<button type="button" class="btn btn-ghost-dark btn-sm" data-action="seat-add">+ Adicionar jogador</button>' : '') +
          '<p class="form-erro" id="form-erro" role="alert"></p>' +
          '<button type="submit" class="btn btn-primary">Protocolar partida</button>' +
        '</div>' +
        '<p class="form-nota">Cada participante confirma com ' + (demo ? 'a própria identidade de teste' : 'sua própria conta') + '. A vitória só conta quando todos confirmarem.</p>' +
      '</div>' +
    '</form></div>';
  }

  var matchFilter = 'todas';
  function viewCompeticoes() {
    var list = state.matches.slice().sort(function (a, b) { return b.number - a.number; });
    var pend = list.filter(function (m) { return !isCounted(m); });
    var done = list.filter(isCounted);
    var mine = pend.filter(function (m) { return m.players.some(function (p) { return p.memberId === state.currentId && !m.confirmations[p.memberId]; }); });
    var shown = matchFilter === 'pendentes' ? pend : matchFilter === 'homologadas' ? done : matchFilter === 'minhas' ? mine : list;
    function tab(id, label, n) {
      return '<button type="button" class="filtro' + (matchFilter === id ? ' ativo' : '') + '" data-action="filter" data-f="' + id + '" aria-pressed="' + (matchFilter === id) + '">' + label + ' <span>' + n + '</span></button>';
    }
    return '<header class="sec-cab">' +
        '<p class="kicker">Setor 01</p>' +
        '<h1 class="sec-titulo">Competições</h1>' +
        '<p class="sec-lede">Partidas de Commander. O vencedor é indicado na hora; a vitória só entra na conta quando a mesa inteira assina.</p>' +
      '</header>' +
      '<div class="comp-grid">' +
        '<section class="comp-form" aria-labelledby="t-novo"><h2 id="t-novo" class="bloco-titulo">Registrar partida</h2>' +
          (state.members.length >= 2 ? viewForm() : '<p class="vazio">É preciso que outro participante entre no Gabinete para registrar uma partida.</p>') + '</section>' +
        '<section class="comp-lista" aria-labelledby="t-mesa">' +
          '<h2 id="t-mesa" class="bloco-titulo">Mesas registradas</h2>' +
          '<div class="filtros" role="group" aria-label="Filtrar partidas">' +
            tab('todas', 'Todas', list.length) + tab('pendentes', 'Aguardando', pend.length) + tab('minhas', 'Minhas pendências', mine.length) + tab('homologadas', 'Homologadas', done.length) +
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
        p_id: matchId, p_bracket: Number(draft.bracket), p_winner: draft.seats[draft.winnerIdx].memberId,
        p_players: players.map(function (p) {
          return {
            memberId: p.memberId, commander: p.commander,
            image: p.image?.startsWith('https://cards.scryfall.io/') ? p.image : null
          };
        })
      }, function () {
        draft = null;
        matchFilter = 'todas';
        render();
        toast('Partida registrada. Cada jogador precisa confirmar o resultado.');
        document.getElementById(matchId)?.scrollIntoView({ block: 'start' });
      }, err);
    }
    var match = {
      id: uid('p'), number: state.nextNumber++, createdAt: new Date().toISOString(), bracket: Number(draft.bracket),
      registeredBy: state.currentId, players: players, winnerId: draft.seats[draft.winnerIdx].memberId,
      confirmations: {}, countedAt: null, sample: false
    };
    state.matches.push(match);
    draft = null;
    matchFilter = 'todas';
    save();
    render();
    toast('Expediente nº ' + pad(match.number) + ' protocolado. Agora cada participante precisa confirmar.');
    var el = document.getElementById(match.id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ----- Comunidade ----- */
  function viewComunidade() {
    return '<header class="sec-cab">' +
        '<p class="kicker">Setor 02</p>' +
        '<h1 class="sec-titulo">Comunidade</h1>' +
        '<p class="sec-lede">' + (demo ? 'Avatares de exemplo da demonstração.' : 'Membros do servidor que já entraram no Gabinete.') + '</p>' +
      '</header>' +
      '<div class="membros">' + state.members.map(function (m, idx) {
        var s = statsFor(m.id);
        return '<a class="membro" href="#/perfil/' + esc(m.id) + '">' +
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
        '</dl>' +
      '</div>' +
      banners +
      (own || !demo ? '' : '<p class="aviso-edicao">Para editar este perfil, troque a identidade de teste. <button type="button" class="btn btn-link btn-sm" data-action="as" data-member="' + esc(m.id) + '">Testar como ' + esc(m.name) + '</button></p>') +
      '<section aria-labelledby="t-vitrine">' +
        '<h2 id="t-vitrine" class="bloco-titulo">Vitrine de mazos</h2>' +
        '<div class="vitrine">' + (decks || '<p class="vazio">Nenhum mazo arquivado.</p>') + '</div>' +
      '</section>' +
      '<section aria-labelledby="t-conq">' +
        '<h2 id="t-conq" class="bloco-titulo">Conquistas</h2>' +
        '<ul class="conquistas">' + achievements + '</ul>' +
      '</section>' +
    '</article>';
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
    if (!state) { app.innerHTML = viewGate(); return; }
    var r = parseRoute();
    var html, nav = r.page;
    if (r.page === 'competicoes') html = viewCompeticoes();
    else if (r.page === 'comunidade') html = viewComunidade();
    else if (r.page === 'perfil') { html = viewPerfil(r.arg); nav = 'comunidade'; }
    else { html = viewHome(); nav = 'inicio'; }
    app.innerHTML = html;
    document.body.dataset.page = nav;
    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var titles = { inicio: 'Gabinete de Decisões Ruins', competicoes: 'Competições · Gabinete', comunidade: 'Comunidade · Gabinete' };
    document.title = r.page === 'perfil' && member(r.arg) ? member(r.arg).name + ' · Gabinete' : (titles[nav] || titles.inicio);
  }
  var lastPage = null;
  window.addEventListener('hashchange', function () {
    var p = parseRoute();
    if (p.page !== 'perfil') bannerPickerOpen = false;
    if (p.page !== 'competicoes') draft = null;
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
        state = D.seed(); draft = null; save(); renderIdentity(); render(); toast('Dados de exemplo restaurados.');
      }
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'identity') { setIdentity(t.value); return; }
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
      useServerState(snapshot);
    }).catch(showGate);
    window.addEventListener('focus', function () {
      if (state && !writeBusy && !draft && !editor) {
        refreshServer().catch(function (error) {
          if (error.message === 'membership_required' || error.code === 'PGRST301') showGate(error);
        });
      }
    });
  }
})();
