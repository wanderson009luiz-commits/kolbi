// AudioWorklet 'gravador': só repassa cada bloco do canal 0 para a página.
class GravadorProcessor extends AudioWorkletProcessor {
  process(entradas) {
    const canal = entradas[0] && entradas[0][0];
    if (canal) this.port.postMessage(canal.slice());
    return true;
  }
}

registerProcessor('gravador', GravadorProcessor);
