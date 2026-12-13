const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(files, expression, globals = {}) {
  const code = files.map(name => fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8'));
  return vm.runInNewContext([...code, expression].join('\n'), globals);
}

module.exports = load;
