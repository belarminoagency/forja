/* Forja · importar um plano de treino que a pessoa já tem (texto colado, PDF, Word ou .txt).
   Lê o texto e separa: treinos (com dias), exercícios (séries e repetições), descanso, refeições e metas. */
(function(root){
  const DIAS = [
    [0, /\b(domingo|dom)\b/i], [1, /\b(segunda|seg|2ª|2a)\b/i], [2, /\b(ter[çc]a|ter|3ª|3a)\b/i],
    [3, /\b(quarta|qua|4ª|4a)\b/i], [4, /\b(quinta|qui|5ª|5a)\b/i], [5, /\b(sexta|sex|6ª|6a)\b/i],
    [6, /\b(s[áa]bado|s[áa]b)\b/i]
  ];
  const SERIES = /(\d+)\s*(?:[xX×]|s[ée]ries?\s*(?:de|x)?)\s*(\d[^.;]*|at[ée][^.;]*)/;
  const TREINO = /^(treino|dia|ficha)\s*[A-F1-7]\b|superior|inferior|\bpush\b|\bpull\b|\blegs?\b|\bupper\b|\blower\b|full ?body|corpo (todo|inteiro)|peito|costas|pernas?|ombros?|bra[çc]os?|gl[úu]teos?|abd[ôo]men|core|cardio/i;
  const FORA = /^(alimenta|dieta|refei|card[áa]pio|regra|progress|como acompanh|acompanhamento|resumo|observa|dicas?\b|meta do|o que voc[êe] tem|equipamento|aquecimento geral)/i;
  const REFEICAO = /^(caf[ée] da manh[ãa]|desjejum|lanche( da manh[ãa]| da tarde| da noite)?|almo[çc]o|jantar|janta|ceia|pr[ée][- ]?treino|p[óo]s[- ]?treino)\s*[:\-–—]\s*(.+)$/i;

  const limpa = s => String(s || "").replace(/\s+/g, " ").trim();
  const diasDe = s => { const out = []; DIAS.forEach(([d, re]) => { if (re.test(s)) out.push(d); }); return out; };

  // Junta linhas quebradas (o PDF quebra uma frase em duas linhas)
  function linhas(txt){
    const brutas = String(txt || "").replace(/\r/g, "").split("\n").map(limpa).filter(Boolean);
    const out = [];
    brutas.forEach(l => {
      const ant = out[out.length - 1];
      const continua = ant && /^[a-zà-ú(]/.test(l) && !REFEICAO.test(l) && !/[.:!?]$/.test(ant);
      if (continua) out[out.length - 1] = ant + " " + l; else out.push(l);
    });
    return out;
  }

  function exercicio(l){
    const m = l.match(SERIES); if (!m || m.index < 2) return null;
    let nome = limpa(l.slice(0, m.index)).replace(/[\s—–\-:|•·]+$/, "").replace(/^[\d\s.)\-•·]+/, "");
    if (!nome || nome.includes(":") || nome.split(" ").length > 9 || /^(exemplo|ex\.|se |quando |fez )/i.test(nome)) return null;
    const n = Math.max(1, Math.min(10, +m[1]));
    let reps = limpa(m[2]).replace(/[,;]$/, "");
    const depois = limpa(l.slice(m.index + m[0].length).replace(/^[.,;\s]+/, ""));
    const sets = `${n} séries ${/^at[ée]/i.test(reps) ? "" : "de "}${reps}`;
    return [nome, depois, sets];
  }

  function ler(txt){
    const L = linhas(txt);
    const treinos = []; let cur = null;
    const refeicoes = []; let descanso = null, kcal = null, prot = null;
    L.forEach(l => {
      const ref = l.match(REFEICAO);
      if (ref){ refeicoes.push({ name: ref[1].charAt(0).toUpperCase() + ref[1].slice(1), txt: limpa(ref[ref.length - 1]) }); cur = null; return; }
      if (!descanso){ const d = l.match(/descans\w*\s*(?:de\s*)?(\d+(?:[.,]\d+)?)\s*(min|minutos?|s\b|seg|segundos?)/i); if (d) descanso = Math.round(parseFloat(d[1].replace(",", ".")) * (/^m/i.test(d[2]) ? 60 : 1)); }
      if (!kcal){ const k = l.match(/(\d{1,2}[.,]?\d{3}|\d{3,4})\s*kcal/i); if (k) kcal = +k[1].replace(/[.,]/g, ""); }
      if (!prot){ const p = l.match(/(\d{2,3})\s*g\s*(?:de\s*)?prote/i); if (p) prot = +p[1]; }
      const ex = exercicio(l);
      if (ex){
        if (!cur){ cur = { name: "Treino " + "ABCDEF"[treinos.length] , dias: [], ex: [] }; treinos.push(cur); }
        cur.ex.push(ex); return;
      }
      if (FORA.test(l)){ cur = null; return; }
      // cabeçalho de treino: linha curta, sem séries, com nome de treino ou dia da semana
      if (l.length <= 70 && (TREINO.test(l) || diasDe(l).length) && !/[.!?]$/.test(l)){
        const nome = limpa(l.replace(/\(.*?\)/g, "").replace(/[:\-–—]+$/, "")) || ("Treino " + "ABCDEF"[treinos.length]);
        cur = { name: nome.slice(0, 40), dias: diasDe(l), ex: [] }; treinos.push(cur);
      }
    });
    const bons = treinos.filter(t => t.ex.length).slice(0, 6);
    return { treinos: bons, refeicoes, descanso, kcal, prot };
  }

  // Monta o plano no formato do Forja: letras A, B, C… e dias da semana
  function paraPlano(r, diasPerfil){
    const workouts = {}, byDay = {}, letras = "ABCDEF";
    r.treinos.forEach((t, i) => {
      const L = letras[i];
      workouts[L] = { name: t.name, focus: t.dias.length ? "" : "", ex: t.ex.map(e => [e[0], e[1] || "", e[2]]) };
      t.dias.forEach(d => { byDay[d] = L; });
    });
    // treinos sem dia: espalha nos dias livres do perfil
    const semDia = Object.keys(workouts).filter(L => !Object.values(byDay).includes(L));
    if (semDia.length){
      const livres = (diasPerfil || [1, 3, 5]).filter(d => byDay[d] === undefined);
      livres.forEach((d, i) => { byDay[d] = semDia[i % semDia.length]; });
    }
    return { workouts, byDay };
  }

  // Texto de PDF (pdf.js), Word (mammoth) ou .txt
  function carrega(src){ return new Promise((ok, erro) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); }); }
  async function textoDoArquivo(file){
    const nome = (file.name || "").toLowerCase();
    if (nome.endsWith(".txt") || file.type === "text/plain") return await file.text();
    if (nome.endsWith(".pdf") || file.type === "application/pdf"){
      if (!window.pdfjsLib){ await carrega("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; }
      const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let out = "";
      for (let p = 1; p <= pdf.numPages; p++){
        const c = await (await pdf.getPage(p)).getTextContent();
        let y = null, linha = "";
        c.items.forEach(it => { const yy = Math.round(it.transform[5]);
          if (y !== null && Math.abs(yy - y) > 2){ out += linha + "\n"; linha = ""; }
          linha += (linha && !linha.endsWith(" ") && !it.str.startsWith(" ") ? " " : "") + it.str; y = yy; if (it.hasEOL){ out += linha + "\n"; linha = ""; y = null; } });
        out += linha + "\n";
      }
      return out;
    }
    if (nome.endsWith(".docx")){
      if (!window.mammoth) await carrega("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js");
      return (await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
    }
    throw new Error("formato");
  }

  root.ForjaImport = { ler, paraPlano, textoDoArquivo, diasDe };
  if (typeof module !== "undefined") module.exports = root.ForjaImport;
})(typeof window !== "undefined" ? window : globalThis);
