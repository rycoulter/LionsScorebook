// STORE archive. PNG pixels are already compressed.
export async function pair(files){
 let pos=0,size=0;const bodies=[],dirs=[];
 function bytes(...vals){return new Uint8Array(vals.flatMap(([n,v])=>Array.from({length:n},(_,i)=>v>>>(8*i)&255)))}
 for(const [name,file] of files){
  const data=new Uint8Array(await file.arrayBuffer()),n=new TextEncoder().encode(name);
  let crc=-1;for(const v of data){crc^=v;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const fields=bytes([2,20],[4,0],[2,0],[2,33],[4,~crc],[4,data.length],[4,data.length],[2,n.length],[2,0]);
  const header=bytes([4,0x04034b50]);
  bodies.push(header,fields,n,data);
  dirs.push(bytes([4,0x02014b50],[2,20]),fields,bytes([4,0],[2,0],[4,0],[4,pos]),n);
  size+=46+n.length;pos+=30+n.length+data.length;
 }
 return new Blob([...bodies,...dirs,bytes([4,0x06054b50],[4,0],[2,2],[2,2],[4,size],[4,pos],[2,0])],{type:'application/zip'})
}
