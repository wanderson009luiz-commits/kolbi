// Uso: npm run avaliar -- teste-voz/exports/arquivo.json [--pequeno]
// Transcreve as gravações do export com o Whisper local e imprime a decisão.
import { readFile } from 'node:fs/promises';
import { avaliar } from './avaliar.js';
import { TEXTO_DECISAO } from './pontuar.js';
import { reamostrar } from './wav.js';

const args = process.argv.slice(2);
const pequeno = args.includes('--pequeno');
const arquivo = args.find((a) => !a.startsWith('--'));

if (!arquivo) {
  console.error('Uso: npm run avaliar -- <arquivo.json> [--pequeno]');
  console.error('  <arquivo.json>  export gerado pela página do teste de voz');
  console.error('  --pequeno       usa o Whisper pequeno (mais leve, resultado mais pessimista)');
  process.exit(1);
}

const exportado = JSON.parse(await readFile(arquivo, 'utf8'));

const { pipeline } = await import('@huggingface/transformers');
const modelo = pequeno ? 'onnx-community/whisper-small' : 'onnx-community/whisper-large-v3-turbo';
const opcoes = pequeno ? {} : { dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' } };
console.log(`Carregando o modelo ${modelo} (o primeiro uso baixa o modelo)...`);
const transcritor = await pipeline('automatic-speech-recognition', modelo, opcoes);

const transcrever = async (amostras, taxa) => {
  const em16k = taxa === 16000 ? amostras : reamostrar(amostras, taxa, 16000);
  const saida = await transcritor(em16k, { language: 'portuguese', task: 'transcribe' });
  return saida.text;
};

const { porMic, decisao, frases } = await avaliar(exportado, transcrever);

const pct = (resumo) => (resumo ? `${(resumo.taxaTermos * 100).toFixed(0)}%` : '-');
const perfeitas = (resumo) => (resumo ? `${resumo.frasesPerfeitas}/${resumo.totalFrases}` : '-');
const nomes = { a54: 'Microfone do A54', lapela: 'Lapela' };
const modos = { navegador: 'Navegador', whisper: 'Whisper' };

// Frase por frase, o que foi entendido: dá para conferir se cada erro foi de verdade.
let grupo = '';
for (const f of frases) {
  const titulo = `${nomes[f.mic]}, ${modos[f.modo]}`;
  if (titulo !== grupo) {
    grupo = titulo;
    console.log(`\n${titulo}, frase por frase:`);
  }
  const faltou = f.perdidos.length ? `  (faltou: ${f.perdidos.join(', ')})` : '';
  console.log(`  ${f.id}  ${f.acertos}/${f.total}  "${(f.transcricao ?? '').trim()}"${faltou}`);
}

for (const mic of ['a54', 'lapela']) {
  const { navegador, whisper } = porMic[mic];
  console.log(`\n${nomes[mic]}`);
  console.log(`  Navegador: ${pct(navegador)} dos termos, frases perfeitas ${perfeitas(navegador)}`);
  console.log(`  Whisper:   ${pct(whisper)} dos termos, frases perfeitas ${perfeitas(whisper)}`);
}
console.log(`\nDecisão: ${TEXTO_DECISAO[decisao]}`);
