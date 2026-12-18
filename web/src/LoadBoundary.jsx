import React from 'react';

export default class LoadBoundary extends React.Component{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){
  if(!this.state.failed)return this.props.children;
  return <section role="alert" className="cc-load-failed">
   <h2>We couldn’t open this page</h2>
   <p>Check your connection, then reload to get the latest version of CampusConnect.</p>
   <button type="button" onClick={()=>window.location.reload()}>Reload page</button>
   {this.props.home&&<button type="button" onClick={this.props.home}>Back to overview</button>}
  </section>;
 }
}
