document.addEventListener('click',event=>{document.querySelectorAll('.auth-overflow[open]').forEach(menu=>{if(!menu.contains(event.target))menu.removeAttribute('open');});});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){document.querySelectorAll('.auth-overflow[open]').forEach(menu=>{menu.removeAttribute('open');menu.querySelector('summary')?.focus();});}});
document.querySelectorAll('.auth-overflow-menu a').forEach(link=>link.addEventListener('click',()=>{link.closest('.auth-overflow')?.removeAttribute('open');}));
