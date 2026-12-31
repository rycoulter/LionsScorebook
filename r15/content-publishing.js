if(privateDesk){
 window.ContentPublishing=Object.freeze({
  news:[],media:[],pick:()=>null,invalidate:async()=>{},
  async rpc(method,params){
   if(!['save','read'].includes(method)||params.k!=='news')throw Error('Unsupported operation')
   const res=await pressRequest('/private/editor/'+method,{method:'POST',cache:'no-store',redirect:'error',credentials:'same-origin',
    headers:{'Content-Type':'application/json','X-Editorial':'press-box'},body:JSON.stringify(params)})
   if(res.status===409)throw Error('Changes were not saved. Check the latest story and cover approval before trying again.')
   if(res.status===403)lockEditor()
   if(!res.ok)throw Error('Save or read unconfirmed. Reopen before trying again.')
   return res.json()
  }
 })
}

