mergeInto(LibraryManager.library,{
 Elista_Read:function(p){
    var api=window.ElistaWeb;
    if(!api)return 0;
    var state=api.axis,j=p>>2;
    HEAPF32[j]=state[0];HEAPF32[j+1]=state[1];HEAPF32[j+2]=state[2];
    state[0]=0;state[1]=0;state[2]=0;
    return api.held;
 },
 Elista_Frame:function(p,n){
    var api=window.ElistaWeb,j=p>>2;
    if(api)api.update(HEAPF32.subarray(j,j+n));
 },
 Elista_Message:function(key,data){
    var api=window.ElistaWeb;
    if(api)api.event(UTF8ToString(key),UTF8ToString(data));
 }
});
