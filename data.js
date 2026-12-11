/* Kana na Mão · dados do hiragana (46 básicos), ordem de ensino e palavras do desafio do kit.
   ex: [palavra, leitura, significado]. nota, parecida e tab (rótulo na tabela) são opcionais. */
(function (root) {
  'use strict';

  var LINHAS = [
    { id: 'a', nome: 'Vogais', kana: ['あ', 'い', 'う', 'え', 'お'] },
    { id: 'k', nome: 'Linha K', kana: ['か', 'き', 'く', 'け', 'こ'] },
    { id: 's', nome: 'Linha S', kana: ['さ', 'し', 'す', 'せ', 'そ'] },
    { id: 't', nome: 'Linha T', kana: ['た', 'ち', 'つ', 'て', 'と'] },
    { id: 'n', nome: 'Linha N', kana: ['な', 'に', 'ぬ', 'ね', 'の'] },
    { id: 'h', nome: 'Linha H', kana: ['は', 'ひ', 'ふ', 'へ', 'ほ'] },
    { id: 'm', nome: 'Linha M', kana: ['ま', 'み', 'む', 'め', 'も'] },
    { id: 'y', nome: 'Linha Y', kana: ['や', 'ゆ', 'よ'] },
    { id: 'r', nome: 'Linha R', kana: ['ら', 'り', 'る', 'れ', 'ろ'] },
    { id: 'w', nome: 'Linha W e o N', kana: ['わ', 'を', 'ん'] }
  ];

  var KANA = {
    'あ': { r: 'a', ex: ['あめ', 'ame', 'chuva'], parecida: 'お' },
    'い': { r: 'i', ex: ['いぬ', 'inu', 'cachorro'], parecida: 'り' },
    'う': { r: 'u', ex: ['うみ', 'umi', 'mar'] },
    'え': { r: 'e', ex: ['えき', 'eki', 'estação de trem'] },
    'お': { r: 'o', ex: ['おに', 'oni', 'ogro'], parecida: 'あ' },
    'か': { r: 'ka', ex: ['かさ', 'kasa', 'guarda-chuva'] },
    'き': { r: 'ki', ex: ['きつね', 'kitsune', 'raposa'], parecida: 'さ' },
    'く': { r: 'ku', ex: ['くち', 'kuchi', 'boca'] },
    'け': { r: 'ke', ex: ['けむり', 'kemuri', 'fumaça'] },
    'こ': { r: 'ko', ex: ['こころ', 'kokoro', 'coração'] },
    'さ': { r: 'sa', ex: ['さくら', 'sakura', 'cerejeira'], parecida: 'ち' },
    'し': { r: 'shi', ex: ['しま', 'shima', 'ilha'], nota: 'Foge do padrão da linha: lê-se shi.' },
    'す': { r: 'su', ex: ['すし', 'sushi', 'sushi'] },
    'せ': { r: 'se', ex: ['せかい', 'sekai', 'mundo'] },
    'そ': { r: 'so', ex: ['そら', 'sora', 'céu'] },
    'た': { r: 'ta', ex: ['たこ', 'tako', 'polvo'] },
    'ち': { r: 'chi', ex: ['ちから', 'chikara', 'força'], nota: 'Foge do padrão da linha: lê-se chi.', parecida: 'さ' },
    'つ': { r: 'tsu', ex: ['つき', 'tsuki', 'lua'], nota: 'Foge do padrão da linha: lê-se tsu.' },
    'て': { r: 'te', ex: ['てら', 'tera', 'templo'] },
    'と': { r: 'to', ex: ['とり', 'tori', 'pássaro'] },
    'な': { r: 'na', ex: ['なつ', 'natsu', 'verão'] },
    'に': { r: 'ni', ex: ['にく', 'niku', 'carne'] },
    'ぬ': { r: 'nu', ex: ['ぬの', 'nuno', 'pano'], parecida: 'め' },
    'ね': { r: 'ne', ex: ['ねこ', 'neko', 'gato'], parecida: 'れ' },
    'の': { r: 'no', ex: ['のり', 'nori', 'alga nori'] },
    'は': { r: 'ha', ex: ['はな', 'hana', 'flor'], nota: 'Como partícula, lê-se wa.', parecida: 'ほ' },
    'ひ': { r: 'hi', ex: ['ひと', 'hito', 'pessoa'] },
    'ふ': { r: 'fu', ex: ['ふね', 'fune', 'barco'], nota: 'Som entre f e h: fu.' },
    'へ': { r: 'he', ex: ['へや', 'heya', 'quarto'], nota: 'Como partícula, lê-se e.' },
    'ほ': { r: 'ho', ex: ['ほし', 'hoshi', 'estrela'], parecida: 'は' },
    'ま': { r: 'ma', ex: ['まち', 'machi', 'cidade'] },
    'み': { r: 'mi', ex: ['みみ', 'mimi', 'orelha'] },
    'む': { r: 'mu', ex: ['むし', 'mushi', 'inseto'] },
    'め': { r: 'me', ex: ['めがね', 'megane', 'óculos'], parecida: 'ぬ' },
    'も': { r: 'mo', ex: ['もり', 'mori', 'floresta'] },
    'や': { r: 'ya', ex: ['やま', 'yama', 'montanha'] },
    'ゆ': { r: 'yu', ex: ['ゆき', 'yuki', 'neve'] },
    'よ': { r: 'yo', ex: ['よる', 'yoru', 'noite'] },
    'ら': { r: 'ra', ex: ['からす', 'karasu', 'corvo'] },
    'り': { r: 'ri', ex: ['りんご', 'ringo', 'maçã'], parecida: 'い' },
    'る': { r: 'ru', ex: ['くるま', 'kuruma', 'carro'], parecida: 'ろ' },
    'れ': { r: 're', ex: ['れきし', 'rekishi', 'história'], parecida: 'わ' },
    'ろ': { r: 'ro', ex: ['いろ', 'iro', 'cor'], parecida: 'る' },
    'わ': { r: 'wa', ex: ['わたし', 'watashi', 'eu'], parecida: 'ね' },
    'を': { r: 'o', tab: 'wo', ex: ['ほんを よむ', 'hon o yomu', 'ler um livro'], nota: 'Só aparece como partícula e lê-se o. Na tabela e no teclado, aparece como wo.' },
    'ん': { r: 'n', ex: ['ほん', 'hon', 'livro'], nota: 'Nunca começa palavra.' }
  };

  /* Tabela no formato tradicional (colunas a, i, u, e, o). null = casa vazia. */
  var GRADE = [
    ['あ', 'い', 'う', 'え', 'お'],
    ['か', 'き', 'く', 'け', 'こ'],
    ['さ', 'し', 'す', 'せ', 'そ'],
    ['た', 'ち', 'つ', 'て', 'と'],
    ['な', 'に', 'ぬ', 'ね', 'の'],
    ['は', 'ひ', 'ふ', 'へ', 'ほ'],
    ['ま', 'み', 'む', 'め', 'も'],
    ['や', null, 'ゆ', null, 'よ'],
    ['ら', 'り', 'る', 'れ', 'ろ'],
    ['わ', null, null, null, 'を'],
    ['ん', null, null, null, null]
  ];

  /* Desafio do kit: só palavras sem caractere repetido, porque o kit tem uma peça de cada. */
  var PALAVRAS = [
    ['あい', 'ai', 'amor'], ['いえ', 'ie', 'casa'], ['うえ', 'ue', 'em cima'], ['あお', 'ao', 'azul'],
    ['あか', 'aka', 'vermelho'], ['かお', 'kao', 'rosto'], ['あき', 'aki', 'outono'], ['いか', 'ika', 'lula'],
    ['いけ', 'ike', 'lagoa'], ['こい', 'koi', 'carpa'], ['きく', 'kiku', 'crisântemo'], ['えき', 'eki', 'estação'],
    ['かさ', 'kasa', 'guarda-chuva'], ['しま', 'shima', 'ilha'], ['すし', 'sushi', 'sushi'], ['せかい', 'sekai', 'mundo'],
    ['あさ', 'asa', 'manhã'], ['いす', 'isu', 'cadeira'], ['くち', 'kuchi', 'boca'], ['たこ', 'tako', 'polvo'],
    ['つき', 'tsuki', 'lua'], ['きつね', 'kitsune', 'raposa'], ['いぬ', 'inu', 'cachorro'], ['うみ', 'umi', 'mar'],
    ['おに', 'oni', 'ogro'], ['なつ', 'natsu', 'verão'], ['にく', 'niku', 'carne'], ['ぬの', 'nuno', 'pano'],
    ['ねこ', 'neko', 'gato'], ['はな', 'hana', 'flor'], ['ひと', 'hito', 'pessoa'], ['ふね', 'fune', 'barco'],
    ['ほし', 'hoshi', 'estrela'], ['まち', 'machi', 'cidade'], ['むし', 'mushi', 'inseto'], ['あめ', 'ame', 'chuva'],
    ['けむり', 'kemuri', 'fumaça'], ['やま', 'yama', 'montanha'], ['へや', 'heya', 'quarto'], ['ゆき', 'yuki', 'neve'],
    ['よる', 'yoru', 'noite'], ['もり', 'mori', 'floresta'], ['のり', 'nori', 'alga nori'], ['そら', 'sora', 'céu'],
    ['さくら', 'sakura', 'cerejeira'], ['からす', 'karasu', 'corvo'], ['くるま', 'kuruma', 'carro'], ['いろ', 'iro', 'cor'],
    ['れきし', 'rekishi', 'história'], ['てら', 'tera', 'templo'], ['とり', 'tori', 'pássaro'], ['ちから', 'chikara', 'força'],
    ['わたし', 'watashi', 'eu'], ['ほん', 'hon', 'livro']
  ];

  var ORDEM = [];
  LINHAS.forEach(function (l) { ORDEM = ORDEM.concat(l.kana); });

  var api = { LINHAS: LINHAS, KANA: KANA, GRADE: GRADE, PALAVRAS: PALAVRAS, ORDEM: ORDEM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KANA_DADOS = api;
})(typeof window !== 'undefined' ? window : globalThis);
