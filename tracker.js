export async function createTracker(){
 const {FilesetResolver,FaceLandmarker,PoseLandmarker}=await import('./vision.mjs')
 const files=await FilesetResolver.forVisionTasks(new URL('.',location.href).href.slice(0,-1))
 const options=name=>({baseOptions:{modelAssetPath:name+'.task'},runningMode:'VIDEO'})
 const face=await FaceLandmarker.createFromOptions(files,{...options('face'),outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true})
 try{
  const pose=await PoseLandmarker.createFromOptions(files,options('pose'))
  return (image,time,body)=>{
   if(body){
    const {landmarks,worldLandmarks}=pose.detectForVideo(image,time)
    return {landmarks,worldLandmarks}
   }
   const d=face.detectForVideo(image,time)
   return {matrix:d.facialTransformationMatrixes[0]?.data,values:Object.fromEntries((d.faceBlendshapes[0]?.categories||[]).map(c=>[c.categoryName,c.score]))}
  }
 }catch(error){face.close();throw error}
}
