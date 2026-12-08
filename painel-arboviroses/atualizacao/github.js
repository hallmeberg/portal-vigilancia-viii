/* Acesso ao GitHub para a página de atualização: ler arquivos do repositório e publicar
   vários arquivos num único commit (API Git Data). Funciona no navegador e no Node 18+. */
(function (global) {
  'use strict';
  const API = 'https://api.github.com';

  function cliente(token, owner, repo) {
    const base = `${API}/repos/${owner}/${repo}`;
    async function req(caminho, op = {}) {
      const h = Object.assign({ Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, op.headers || {});
      if (token) h.Authorization = 'Bearer ' + token;
      if (op.body) h['Content-Type'] = 'application/json';
      const r = await fetch(caminho.startsWith('http') ? caminho : base + caminho, { method: op.method || 'GET', headers: h, body: op.body ? JSON.stringify(op.body) : undefined, cache: 'no-store' });
      if (!r.ok) {
        let msg = ''; try { msg = (await r.json()).message || ''; } catch (e) { /* sem corpo */ }
        const err = new Error(explicar(r.status, msg)); err.status = r.status; err.detalhe = msg; throw err;
      }
      return op.raw ? r.text() : r.json();
    }
    function explicar(st, msg) {
      if (st === 401) return 'O GitHub não aceitou o token (vencido, apagado ou copiado errado). Gere um novo token e cole de novo.';
      if (st === 403 && /rate limit/i.test(msg)) return 'O GitHub limitou o número de pedidos por agora. Espere alguns minutos e tente de novo.';
      if (st === 403 || st === 404) return 'Este token não tem permissão para gravar no repositório. Confira se você aceitou o convite de colaboradora e se o token tem a permissão "public_repo".';
      if (st === 409 || st === 422) return 'O repositório mudou enquanto você conferia (outra pessoa publicou). Clique em Conferir de novo e publique.';
      return `O GitHub respondeu com erro ${st}${msg ? ': ' + msg : ''}.`;
    }
    const b64 = (texto) => {
      const bytes = new TextEncoder().encode(texto); let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return (typeof btoa === 'function') ? btoa(s) : Buffer.from(s, 'binary').toString('base64');
    };
    return {
      async quemSou() {
        const u = await req(`${API}/user`); const rp = await req('');
        return { login: u.login, nome: u.name || u.login, podeGravar: !!(rp.permissions && rp.permissions.push), ramo: rp.default_branch };
      },
      async ultimoCommit(ramo) { return (await req(`/git/ref/heads/${ramo}`)).object.sha; },
      async arquivo(caminho, ref) { return req(`/contents/${caminho.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`, { raw: true, headers: { Accept: 'application/vnd.github.raw+json' } }); },
      /* arquivos: [{caminho, conteudo}] ; pai: sha do commit que foi lido (protege contra publicar por cima de outra atualização) */
      async publicar(ramo, pai, arquivos, mensagem) {
        const atual = await this.ultimoCommit(ramo);
        if (atual !== pai) { const e = new Error('O repositório mudou enquanto você conferia (outra pessoa publicou). Clique em Conferir de novo e publique.'); e.status = 409; throw e; }
        const commit = await req(`/git/commits/${pai}`);
        const itens = [];
        for (const a of arquivos) { const bl = await req('/git/blobs', { method: 'POST', body: { content: b64(a.conteudo), encoding: 'base64' } }); itens.push({ path: a.caminho, mode: '100644', type: 'blob', sha: bl.sha }); }
        const arv = await req('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: itens } });
        const novo = await req('/git/commits', { method: 'POST', body: { message: mensagem, tree: arv.sha, parents: [pai] } });
        await req(`/git/refs/heads/${ramo}`, { method: 'PATCH', body: { sha: novo.sha, force: false } });
        return novo;
      },
    };
  }

  const api = { cliente };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.GitHubPub = api;
})(typeof window !== 'undefined' ? window : globalThis);
