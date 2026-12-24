/** Antes dos testes do navegador: sobe o site. Depois deles: desliga e apaga o banco da rodada. */
const { subir } = require('./servidor.cjs');

module.exports = async function ligar() {
  const { parar } = await subir();
  return parar;
};
