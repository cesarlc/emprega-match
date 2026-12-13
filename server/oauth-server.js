// O servidor mora na RAIZ do repo (oauth-server.js) para o deploy pelo
// GitHub na Hostinger achar o arquivo de entrada. Este arquivo é só um
// atalho para os testes/smoke que importam de server/.
module.exports = require('../oauth-server.js');
