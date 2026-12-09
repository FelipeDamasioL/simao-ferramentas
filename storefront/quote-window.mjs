// Reserve the tab during the click, before the asynchronous stock check.
export async function openQuoteWindow(prepareUrl,browser=window){
 const tab=browser.open('about:blank','_blank');
 if(tab)tab.opener=null;
 try{
  const url=await prepareUrl();
  if(!url){tab?.close();return null;}
  if(!tab||tab.closed)return {url,opened:false};
  tab.location.replace(url);
  return {url,opened:true};
 }catch(error){tab?.close();throw error;}
}
