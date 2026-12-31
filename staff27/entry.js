document.addEventListener('click',e=>{
 if(e.target.closest('[data-v8-staff],[data-club-entry]')){
  e.preventDefault();e.stopImmediatePropagation();location.assign('/staff.html')
 }
},true)
