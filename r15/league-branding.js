// Pure directory and artwork helpers. The registry remains the sole published source.
const leagueBranding = (() => {
  const hex = s => /^#?[\da-f]{6}$/i.test(s.trim()) ? "#"+s.trim().replace("#","").toUpperCase() : "";
  const neutral="#17263D";
  const colors=["primary","secondary","atmosphere"];
  function directory(registry,year){
    return registry.directoryEntries().map(({id,aliases})=>{
      const b=registry.teamBrand(id,"opponent",year);
      return {id,name:b.name,short:b.shortName,code:b.abbreviation,alias:b.name,aliases,
        primary:b.primary||neutral,secondary:b.secondary||"#F4F1EA",atmosphere:b.atmosphere,
        review:!b.primary,repo:b.logo,source:"repo",archived:false,version:0};
    });
  }
  function validate(d,teams,normalize){
    if(!d.name.trim()||!d.short.trim()||!d.code.trim())return "Enter a full name, display name and abbreviation.";
    if(!/^[a-z0-9]{1,6}$/i.test(d.code))return "Use 1–6 letters or digits for the abbreviation.";
    const keys=[d.name,d.short,d.code,d.alias].filter(s=>s.trim()).map(normalize);
    if(keys.some(k=>!k))return "Use recognizable names and aliases.";
    for(const t of teams){
      if(t.id===d.id)continue;
      if([t.id,t.name,t.short,t.code,t.alias,...t.aliases].some(x=>keys.includes(normalize(x))))
        return "Name, alias or code conflicts with "+t.name+". Resolve the mapping before saving.";
    }
    if(colors.some(k=>!hex(d[k])))return "Correct the highlighted six-digit colors.";
    return "";
  }
  function palette(data){
    const bins=new Map();
    for(let i=0;i<data.length;i+=4){
      if(data[i+3]<204)continue;
      const rgb=[data[i],data[i+1],data[i+2]],max=Math.max(...rgb),min=Math.min(...rgb);
      const key=rgb.map(v=>v>>4).join(",");
      if(!bins.has(key))bins.set(key,{sum:[0,0,0],n:0,weight:0});
      const bin=bins.get(key);
      bin.n++;bin.weight+=(max<36||min>222 ? .09 : 1)*(1+(max-min)/170);
      rgb.forEach((v,j)=>bin.sum[j]+=v);
    }
    if(!bins.size)throw Error("No opaque pixels to sample. Enter colors manually.");
    const list=[...bins.values()].sort((a,b)=>b.weight-a.weight).map(b=>b.sum.map(v=>v/b.n));
    const main=list[0],light=main[0]*.21+main[1]*.72+main[2]*.07;
    const chroma=a=>a.map(x=>x-Math.min(...a));
    const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
    const second=list.find(c=>distance(chroma(main),chroma(c))>100 && distance(main,c)>90)
      ||list.find(c=>distance(c,main)>155 && Math.max(...chroma(c))<36);
    const format=a=>"#"+a.map(v=>Math.round(v).toString(16).padStart(2,"0")).join("").toUpperCase();
    const strength=Math.min(.84,155/Math.max(...main,1));
    return {primary:format(main),secondary:second?format(second):light>145?neutral:"#F4F1EA",
      atmosphere:format(main.map((v,i)=>v*strength+[23,38,61][i]*(1-strength)))};
  }
  function sample(image,size=112){
    const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    const ratio=size/Math.max(image.naturalWidth,image.naturalHeight);
    ctx.drawImage(image,0,0,image.naturalWidth*ratio,image.naturalHeight*ratio);
    return ctx.getImageData(0,0,size,size).data;
  }
  function dimensions(bytes,type){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const text=(start,len)=>String.fromCharCode(...bytes.slice(start,start+len));
    const u32=(i,little=false)=>view.getUint32(i,little);
    const bad=()=>{throw Error("Invalid or unsupported file. Choose a static PNG or WebP.");};
    let w,h;
    if(bytes.length<30)bad();
    if(type==="image/png" && text(0,8)==="\x89PNG\r\n\x1a\n" && u32(8)===13 && text(12,4)==="IHDR"){
      w=u32(16);h=u32(20);
      let i=8;
      while(i+12<=bytes.length){
        const kind=text(i+4,4);
        if(kind==="acTL")bad();
        const end=i+8+u32(i);
        if(end+4>bytes.length)bad();
        let crc=-1;
        for(let j=i+4;j<end;j++){
          crc^=bytes[j];
          for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
        }
        if((~crc>>>0)!==u32(end))bad();
        i=end+4;
        if(kind==="IEND")break;
      }
      if(i!==bytes.length||text(i-8,4)!=="IEND")bad();
    }else if(type==="image/webp"&&text(0,4)==="RIFF"&&text(8,4)==="WEBP"&&u32(4,true)+8===bytes.length){
      let i=12;
      while(i+8<=bytes.length){
        const n=u32(i+4,true),kind=text(i,4);
        if(kind==="ANIM"||kind==="ANMF"||i+8+n>bytes.length)bad();
        let x,y;
        if(kind==="VP8X"&&n===10){
          if(bytes[i+8]&2)bad();
          x=1+(u32(i+12,true)&0xffffff);y=1+(u32(i+14,true)>>>8);
        }else if(kind==="VP8L"&&n>=5&&bytes[i+8]===47){
          const bits=u32(i+9,true);x=1+(bits&16383);y=1+((bits>>>14)&16383);
        }else if(kind==="VP8 "&&n>=10){
          x=view.getUint16(i+14,true)&16383;y=view.getUint16(i+16,true)&16383;
        }else if(kind!=="ALPH"&&kind!=="ICCP"&&kind!=="EXIF"&&kind!=="XMP ")bad();
        if(x!==undefined){if(w!==undefined&&(x!==w||y!==h))bad();w=x;h=y}
        i+=8+n+n%2;
      }
      if(i!==bytes.length)bad();
    }else bad();
    if(!w||!h||w>2048||h>2048)throw Error("Choose artwork up to 2048 × 2048 pixels.");
    return [w,h];
  }
  async function validateFile(file){
    if(!file?.size||file.size>500000)throw Error("Choose a nonempty file up to 500,000 bytes.");
    if(!((file.type==="image/png"&&/\.png$/i.test(file.name))||(file.type==="image/webp"&&/\.webp$/i.test(file.name))))
      throw Error("Only PNG and WebP files are allowed.");
    const [w,h]=dimensions(new Uint8Array(await file.arrayBuffer()),file.type);
    const image=new Image(),url=URL.createObjectURL(file);
    try{
      image.src=url;await image.decode();
      if(w!==image.naturalWidth||h!==image.naturalHeight)throw Error("Invalid dimensions.");
      const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);
      const data=ctx.getImageData(0,0,w,h).data;
      let clear=false,visible=false;
      for(let i=3;i<data.length;i+=4){if(data[i]<32)clear=true;if(data[i]>100)visible=true}
      if(!clear||!visible)throw Error("Use a visible mark with a transparent background.");
    }finally{URL.revokeObjectURL(url)}
  }
  return {hex,neutral,colors,directory,validate,palette,sample,dimensions,validateFile};
})();
