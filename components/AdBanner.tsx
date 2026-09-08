import React from 'react';

export default function AdBanner({ dataAa = "2454688" }: { dataAa?: string }) {
  return (
    <div 
      style={{ 
        width: '100%', 
        margin: 'auto', 
        position: 'relative', 
        zIndex: 99998,
        marginBottom: '40px'
      }}
    >
      <iframe 
        data-aa={dataAa} 
        src={`//acceptable.a-ads.com/${dataAa}/?size=Adaptive`} 
        style={{
          border: 0, 
          padding: 0, 
          width: '70%', 
          height: 'auto', 
          overflow: 'hidden',
          display: 'block',
          margin: 'auto'
        }}
      />
    </div>
  );
}
