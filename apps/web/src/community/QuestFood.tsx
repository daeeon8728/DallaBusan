import {GuideDetailSchema,type Locale} from '@trip-fit/domain';
import {useGuideRequest} from '../hooks/useGuideRequest.js';
import {communityCopy} from './copy.js';
export function QuestFood({id,locale}:{id:string;locale:Locale}){
 const c=communityCopy(locale),request=useGuideRequest('/api/guides/food/'+encodeURIComponent(id)+'?locale='+locale,GuideDetailSchema);
 const item=request.value?.item;
 return <div className="quest-food-preview">
   {request.pending&&<p role="status">{c.loading}</p>}
   {request.error&&<p role="alert">{c.failed}<button onClick={request.retry}>{c.retry}</button></p>}
   {item&&<><h3>{item.name}</h3>{item.imageUrl&&<img src={item.imageUrl} alt={item.name} loading="lazy"/>}
     <p>{item.address}</p>{item.menu&&<p>{item.menu}</p>}
     {request.value?.source.credit&&<small>{item.imageCredit??request.value.source.credit}</small>}
   </>}
 </div>;
}
