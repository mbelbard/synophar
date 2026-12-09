/* Calculs de démonstration partagés par les vues. Aucun appel serveur. */
(function(root){
  'use strict';
  function amount(lines){return lines.reduce((sum,l)=>sum+l.qty*l.price*(1-l.discount/100),0)}
  function situation(client,orderAmount=0){
    const projected=client.outstanding+orderAmount;
    const hasCredit=client.credit>0;
    return {projected,hasCredit,exceeded:hasCredit&&projected>client.credit,available:hasCredit?Math.max(0,client.credit-client.outstanding):0,overdue:client.overdue>0};
  }
  function stock(lines,catalog){
    const grouped=new Map();
    lines.forEach(l=>grouped.set(l.code,(grouped.get(l.code)||0)+l.qty));
    return [...grouped].map(([code,requested])=>{
      const p=catalog.find(p=>p.code===code);
      const available=p?.stock||0;
      return {code,requested,available,missing:Math.max(0,requested-available),lot:p?.lot||'—',expiry:p?.expiry||null};
    });
  }
  const api={amount,situation,stock};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.SynopharDemo=api;
})(typeof window!=='undefined'?window:this);
