/* Stockfish.js 19.0.2, GPLv3. https://github.com/nmrugg/stockfish.js */
const stockfishPackage = 'https://unpkg.com/stockfish@19.0.2/bin/';
const nativeFetch = self.fetch.bind(self);
self.fetch = (input, options) => {
  const url = typeof input === 'string' ? input : input.url;
  if (/stockfish-19-single\.wasm(?:[?#]|$)/.test(url)) {
    return nativeFetch(stockfishPackage + 'stockfish-19-single.wasm', options);
  }
  return nativeFetch(input, options);
};
importScripts(stockfishPackage + 'stockfish-19-single.js');
