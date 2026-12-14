// Som cru: PCM de 16 bits, do jeito que o Gemini manda e recebe, em base64.

/** @param {Int16Array} som */
export function paraBase64(som) {
  const bytes = new Uint8Array(som.buffer, som.byteOffset, som.byteLength);
  let letras = '';
  for (let i = 0; i < bytes.length; i += 8192) letras += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(letras);
}

/** @returns {Int16Array} */
export function deBase64(texto) {
  const letras = atob(texto);
  const bytes = new Uint8Array(letras.length);
  for (let i = 0; i < letras.length; i++) bytes[i] = letras.charCodeAt(i);
  return new Int16Array(bytes.buffer, 0, bytes.length >> 1);
}
