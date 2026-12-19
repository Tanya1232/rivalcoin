let detect
onmessage=async({data})=>{
 const {image,time,body}=data
 try{
  if(!image){
   const {createTracker}=await import('./tracker.js')
   detect=await createTracker()
   postMessage({ready:true})
  }else postMessage(detect(image,time,body))
 }catch(error){postMessage({error:String(error)})}
 finally{image?.close()}
}
