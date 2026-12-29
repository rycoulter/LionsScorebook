const fs = require('node:fs')
const {Resvg,initWasm}=require('./package/index.js')
;(async()=>{
 await initWasm(fs.readFileSync('package/index_bg.wasm'))
 const svg=fs.readFileSync('mark.svg','utf8').replace(/^[^]*?<svg /,'<svg x="343" y="38" width="514" height="554" ')
 const card='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#041324"/>'+svg+'</svg>'
 const result=new Resvg(card).render()
 if(result.width!==1200||result.height!==630)throw Error('size')
 fs.writeFileSync('result.png',result.asPng(),{flag:'wx'})
})()
