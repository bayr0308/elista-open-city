#if UNITY_EDITOR
using System;
using UnityEngine;
using static UnityEngine.Mathf;
using System.Collections.Generic;

namespace Elista
{
    // This lives in the same assembly as the player in the editor only.
    // Always use the production Survey, collision queries and A* implementation.
    public static class CityChecks
    {
        [UnityEditor.MenuItem("Elista/Check delivery routes")]
        public static void CheckRoutes(){Debug.Log(Audit());}
        public static string Audit()
        {
            var city=new Survey();var routes=new Route(city);
            int pairs=0,unsafePairs=0,badEndpoints=0,overlap=0;
            float longest=0;
            var blockers=new Dictionary<string,int>();
            var sample=new List<string>();
            var result="";
            foreach(var stop in city.stops)
                if(!city.Clear(stop.point,.52f))badEndpoints++;
            for(int i=0;i<city.cafes;i++){
                var cafe=city.stops[i];int jobs=0,blocked=0;
                for(int j=city.cafes;j<city.stops.Length;j++){
                    var home=city.stops[j];
                    float d=Vector2.Distance(cafe.point,home.point);
                    if(d<115||d>2330)continue;
                    var path=routes.Find(cafe.point,home.point,false);
                    if(path.Count<2||path[0]!=cafe.point||path[path.Count-1]!=home.point||routes.Length<d-.1f)
                        throw new Exception("Invalid route "+i+" → "+j);
                    longest=Max(longest,routes.Length);
                    pairs++;jobs++;
                    bool problem=false;
                    for(int t=1;t<path.Count;t++){
                        Vector2 a=path[t-1],b=path[t];
                        int n=Max(1,CeilToInt(Vector2.Distance(a,b)/1.16f));
                        for(int k=0;k<=n;k++){
                            Vector2 p=Vector2.Lerp(a,b,k/(float)n),q=p;
                            if(!city.Resolve(ref q,.404f,true))continue;
                            if(Vector2.Distance(q,p)>.42f)overlap++;
                            var tag=RoundToInt(p.x/10)*10+","+RoundToInt(p.y/10)*10;
                            blockers.TryGetValue(tag,out int value);blockers[tag]=value+1;
                            if(!problem&&sample.Count<8)sample.Add(i+"/"+j+" "+p+" push "+(p-q).magnitude.ToString("F1"));
                            problem=true;
                        }
                    }
                    if(problem){blocked++;unsafePairs++;}
                }
                result+=" "+cafe.name+" "+(jobs-blocked)+"/"+jobs;
            }
            var sorted=new List<KeyValuePair<string,int>>(blockers);sorted.Sort((a,b)=>b.Value.CompareTo(a.Value));
            if(sorted.Count>9)sorted.RemoveRange(9,sorted.Count-9);
            return "Venues "+city.cafes+" • Addresses "+(city.stops.Length-city.cafes)+" • Bad endpoints "+badEndpoints+
                " • Routes "+pairs+" • Longest "+RoundToInt(longest)+" • Collision risks "+unsafePairs+" • Overlap samples "+overlap+
                " • "+result+" • "+string.Join(" | ",sample)+" • "+string.Join(" ",sorted);
        }
    }
}
#endif
