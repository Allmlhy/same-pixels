'use strict';
// A reproducible single-file release. No downloads or transpilation.
const {readFileSync, mkdirSync, writeFileSync} = require('node:fs');
const {join} = require('node:path');
const read = file => readFileSync(join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
function build() {
  return read('index.html')
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
    .replace(/<script src="([\w.-]+)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>');
}
if(require.main===module){
  const folder=join(__dirname,'dist');
  mkdirSync(folder,{recursive:true});
  writeFileSync(join(folder,'index.html'),build());
  console.log('Built dist/index.html');
}
module.exports=build;
