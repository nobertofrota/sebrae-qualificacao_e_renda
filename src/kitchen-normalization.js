'use strict';
// A identidade é municipal. Pontuação editorial e diferenças de acentuação
// não criam uma nova entidade. Não separam-se nomes compostos por barras.
function key(value){return String(value??'').normalize('NFKD').replace(/\p{M}|\p{Cf}/gu,'').toLowerCase().replace(/[.,\-–—]/g,' ').replace(/\s*\/\s*/g,' / ').replace(/\s+/g,' ').trim()}
const aliases=[
 ['caucaia','Associação Educacional para Crianças, Adolescentes e Idosos - AECADI',['Associação Educacional Para Crianças, Adolecentes E Idosos - AECAD','Associação Educacional para Crianças Adolecentes e Idosos - AECADI']],
 ['caucaia','Comunidade Terapêutica Atos',['Comunidade Teraputica Atos']],
 ['fortaleza','Associação de Moradores do Conjunto São Cristovão',['Associação Dos Moradores Do Conjunto São Cristovão']],
 ['maracanau','Centro de Recuperação Mão Amiga',['Centro de rcuperação Mão Amiga']],
 ['ipaporanga','Sindicato dos Trabalhadores Rurais Agricultores e Agricultoras Familiares de Ipaporanga',['Sindicato Dos Trabalhadores Rurais Agricultores e Agricultoras Familiares De Ipaporanga-CE']]
];
aliases.push(...[
  [
    "fortaleza",
    "Conselho Comunitário do Parque Santo Amaro - COMPASA",
    [
      "Cozinha Compasa"
    ]
  ],
  [
    "fortaleza",
    "Conselho Nova Vida - CONVIDA",
    [
      "Convida",
      "Conselho Nova Vida",
      "COZINHA CONSELHO NOVA VIDA - CONVIDA - Jangurussu"
    ]
  ],
  [
    "fortaleza",
    "Instituto Projeto Nobre - Sede 2",
    [
      "Cozinha Nobre 2"
    ]
  ],
  [
    "itaitinga",
    "Associação Amor e Paz Vovó Betinha",
    [
      "Cozinha Vovó Betinha"
    ]
  ],
  [
    "sao goncalo do amarante",
    "Associação Vila Esperança",
    [
      "Vila Esperança",
      "Cozinha Social Vila Esperança"
    ]
  ],
  [
    "sao luis do curu",
    "Instituto Cidadania Pequeno Guerreiro",
    [
      "Cozinha Social Pequeno Guerreiro"
    ]
  ],
  [
    "fortaleza",
    "Ágape",
    [
      "Ágape (17h30 - 21h30)"
    ]
  ],
  [
    "maracanau",
    "Cozinha Mulheres em Ação",
    [
      "Mulheres Em Ação"
    ]
  ],
  [
    "paracuru",
    "Cozinha Social dos Grossos Freixeiras",
    [
      "Cozinha Social das Freixeiras"
    ]
  ],
  [
    "maracanau",
    "Cozinha Prato Pronto",
    [
      "Prato Pronto",
      "Instituto Sos Periferia - ISOP"
    ]
  ],
  [
    "fortaleza",
    "Cozinha Casa do Pão",
    [
      "Casa do Pão"
    ]
  ],
  [
    "fortaleza",
    "Cozinha Projeto Caminho do Bem",
    [
      "PROJETO CAMINHO DO BEM"
    ]
  ],
  [
    "fortaleza",
    "Associação dos Moradores do Conjunto São Bernardo",
    [
      "Cozinha Associação dos Moradores do Conjunto São Bernado"
    ]
  ],
  [
    "pacajus",
    "Associação Filantrópica Educacional Nossa Senhora das Graças",
    [
      "Associação Nossa Senhora das Graças"
    ]
  ],
  [
    "fortaleza",
    "Associação Beneficente às Crianças de Antônio Bezerra",
    [
      "Associação Beneficente As Crianças De Antonio Bezerra",
      "ASS BEN AS CRIANÇAS DE ANTONIO BEZERRA"
    ]
  ],
  [
    "parambu",
    "Cozinha Solidária de Campo Grande",
    [
      "Cozinha Campo Grande"
    ]
  ],
  [
    "quixada",
    "Centro de Desenvolvimento do Trabalho Integrado ao Social – CDTIS",
    [
      "USPR Centro de Desenvolvimento do trabalho Integrado ao Social – CDTIS",
      "DESENVOLVIMENTO DO TRABALHO INTEGRADO AO SOCIAL"
    ]
  ],
  [
    "miraima",
    "Cozinha Pastoral da Criança",
    [
      "Pequenos Reparadores da Paz e Bem Pastoral da Criança"
    ]
  ],
  [
    "paramoti",
    "Cozinha Sindicato dos Trabalhadores Rurais e Agricultores e Agricultoras Familiares de Paramoti - STRAAF",
    [
      "Cozinha Sindicato dos Trabalhadores Rurais e Agricultoras familiares de Paramoti- STRAAF"
    ]
  ],
  [
    "barreira",
    "Projeto Amor Solidário",
    [
      "Amor Solidário"
    ]
  ],
  [
    "parambu",
    "Cozinha Cozinhando com Amor",
    [
      "COZINHANDO COM AMOR"
    ]
  ],
  [
    "palhano",
    "Cozinha Solidária Sede Palhano",
    [
      "Sede Palhano"
    ]
  ],
  [
    "redencao",
    "Paróquia Nossa Senhora de Lourdes - Antônio Diogo",
    [
      "Paróquia Nossa Senhora de Lourdes"
    ]
  ],
  [
    "massape",
    "Associação Comunitária dos Moradores de Mumbaba de Cima",
    [
      "Cozinha Solidária Mumbaba de Cima"
    ]
  ],
  [
    "crato",
    "Associação Comunitária do Sítio Baixa do Maracujá",
    [
      "Assoc. Comun. Do Sitio Baixa Do Maracujá"
    ]
  ],
  [
    "paraipaba",
    "Associação das Mulheres Agricultoras Familiares de Paraipaba",
    [
      "Assoc. Das Mulheres Agricultoras Familiares De Paraipaba"
    ]
  ],
  [
    "sao goncalo do amarante",
    "Conselho Comunitário da Taíba",
    [
      "CCT - Conselho Comunitário Da Taíba"
    ]
  ],
  [
    "pacatuba",
    "Associação dos Moradores do Residencial Orgulho do Ceará",
    [
      "Cozinha Orgulho do Ceará"
    ]
  ],
  [
    "fortaleza",
    "Cozinha Conjunto Sítio São João",
    [
      "Cozinha Sítio São João"
    ]
  ],
  [
    "quixada",
    "Cozinha União Popular",
    [
      "União Popular"
    ]
  ],
  [
    "barreira",
    "Associação Comunitária de Caiana, Cajazeiras e Alto Santo",
    [
      "Assoc. Comunitária de Caiana, Cajazeiras e Alto Santo"
    ]
  ],
  [
    "palmacia",
    "Associação Palmácia dos Sonhos",
    [
      "Cozinha Palmácia dos Sonhos"
    ]
  ],
  [
    "fortaleza",
    "Associação Beneficente Novo Milênio",
    [
      "Novo Milênio"
    ]
  ],
  [
    "fortaleza",
    "Cozinha Solidária Cidade Jardim II",
    [
      "Cozinha Solidária Jardim II"
    ]
  ],
  [
    "fortaleza",
    "Centro Comunitário Cristo Redentor",
    [
      "Cozinha Social do Centro Comunitário Cristo Redentor"
    ]
  ],
  [
    "pacuja",
    "Cozinhando com Amor",
    [
      "Cozinha solidária Cozinhando com Amor"
    ]
  ],
  [
    "pacajus",
    "AICC - Associação Integrada Construindo o Conhecimento",
    [
      "Cozinha AICC Assoc. Integrado Construindo o Conhecimento"
    ]
  ],
  [
    "morada nova",
    "Mulheres Girassóis / Cozinha Vó Zulmira",
    [
      "Mulheres Girassóis / Vó Zulmira"
    ]
  ],
  [
    "morada nova",
    "União dos Moradores Manoel Lopinho",
    [
      "COZINHA UNIÃO DOS MORADORES LOPINHO"
    ]
  ],
  [
    "trairi",
    "Grupo de Mulheres em Movimento Angelim Piancó",
    [
      "Grupo de Mulheres Angelim Piancó"
    ]
  ],
  [
    "guaiuba",
    "CRAS Guaiúba",
    [
      "CRAS Guaiuba/ Guaiuba"
    ]
  ],
  [
    "fortaleza",
    "Associação Beneficente do Centrinho UV10",
    [
      "Cozinha Associação Beneficiente Do Centrinho Da UV10"
    ]
  ]
]);
const explicit=new Map();for(const [city,name,variants] of aliases)for(const v of [name,...variants])explicit.set(city+'|'+key(v),{id:city+'|'+key(name),name});
function normalizeKitchens(data){
 const catalog=new Map(),oldIds=new Set(),slashRecords=data.records.filter(r=>String(r.kitchenRaw??'').includes('/')).length;
 const clean=v=>String(v??'').replace(/\p{Cf}/gu,'').replace(/\s+/g,' ').trim();
 function resolve(r,k){const name=clean(k.name),id=r.city+'|'+key(name);return explicit.get(id)||{id,name}}
 // Escolha uma grafia estável por entidade, independente de filtros.
 for(const r of data.records)for(const k of r.kitchens){
  oldIds.add(k.id);const n=resolve(r,k),current=catalog.get(n.id);
  if(!current||current===current.toUpperCase()&&n.name!==n.name.toUpperCase())catalog.set(n.id,n.name);
 }
 const records=data.records.map(r=>({...r,kitchens:[...new Map(r.kitchens.map(k=>{const n=resolve(r,k);return [n.id,{id:n.id,name:catalog.get(n.id)}]})).values()]}));
 return {...data,records,meta:{...data.meta,kitchenNormalization:{version:2,originalGroups:oldIds.size,normalizedGroups:catalog.size,mergedGroups:oldIds.size-catalog.size,compoundRecords:slashRecords,method:'Município + nome normalizado e catálogo de equivalências revisadas (siglas, nome institucional, cozinha e endereço). Agrupamentos com múltiplas entidades preservados; participações não rateadas.'}}};
}
module.exports={normalizeKitchens,key};
