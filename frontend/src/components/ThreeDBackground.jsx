import React, { useRef, useEffect } from 'react';

export default function ThreeDBackground() {
  const canvasRef = useRef(null);
  const themeRef = useRef({
    bgCore: localStorage.getItem('theme_bg_core') || '#0c1128',
    bgVoid: localStorage.getItem('theme_bg_void') || '#03050a',
    gridCol: localStorage.getItem('theme_grid_col') || '0, 212, 255',
    gridRow: localStorage.getItem('theme_grid_row') || '139, 92, 246',
    gridDot: localStorage.getItem('theme_grid_dot') || '0, 212, 255'
  });

  useEffect(() => {
    const handleThemeChange = () => {
      themeRef.current = {
        bgCore: localStorage.getItem('theme_bg_core') || '#0c1128',
        bgVoid: localStorage.getItem('theme_bg_void') || '#03050a',
        gridCol: localStorage.getItem('theme_grid_col') || '0, 212, 255',
        gridRow: localStorage.getItem('theme_grid_row') || '139, 92, 246',
        gridDot: localStorage.getItem('theme_grid_dot') || '0, 212, 255'
      };
    };

    window.addEventListener('theme-changed', handleThemeChange);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let time = 0;
    
    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    
    window.addEventListener('resize', handleResize);
    handleResize();

    // 3D grid layout configurations
    const gridCols = 22;
    const gridRows = 22;
    const spacing = 65;
    
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const currentTheme = themeRef.current;

      // Draw background gradient
      const bgGrad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, 20,
        canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height)
      );
      bgGrad.addColorStop(0, currentTheme.bgCore);
      bgGrad.addColorStop(1, currentTheme.bgVoid);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      time += 0.012;
      
      const focalLength = 350;
      const centerY = canvas.height * 0.65;
      const centerX = canvas.width / 2;
      
      // Rotation angles (looking down at the plane)
      const angleX = 1.15; 
      const angleY = 0.04 * Math.sin(time * 0.15); // sway animation
      
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);
      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      
      const points = [];
      for (let r = 0; r < gridRows; r++) {
        const rowPoints = [];
        const zCoord = (r - gridRows / 2) * spacing;
        
        for (let c = 0; c < gridCols; c++) {
          const xCoord = (c - gridCols / 2) * spacing;
          
          // Wave equation
          const dist = Math.sqrt(xCoord * xCoord + zCoord * zCoord);
          const yCoord = Math.sin(dist * 0.015 - time) * 32;
          
          // Y rotation
          let xRotY = xCoord * cosY + zCoord * sinY;
          let zRotY = -xCoord * sinY + zCoord * cosY;
          
          // X rotation
          let yRotX = yCoord * cosX - zRotY * sinX;
          let zRotX = yCoord * sinX + zRotY * cosX;
          
          // Projection
          const scale = focalLength / (focalLength + zRotX + 450);
          const screenX = xRotY * scale + centerX;
          const screenY = yRotX * scale + centerY;
          
          rowPoints.push({ screenX, screenY, depth: zRotX, scale });
        }
        points.push(rowPoints);
      }

      // Draw wireframe grid lines
      ctx.lineWidth = 1;
      
      // Column connections
      for (let r = 0; r < gridRows - 1; r++) {
        for (let c = 0; c < gridCols; c++) {
          const p1 = points[r][c];
          const p2 = points[r + 1][c];
          
          const opacity = Math.max(0, Math.min(0.09, (1 - (p1.depth + 300) / 700) * 0.09));
          ctx.strokeStyle = `rgba(${currentTheme.gridCol}, ${opacity})`;
          
          ctx.beginPath();
          ctx.moveTo(p1.screenX, p1.screenY);
          ctx.lineTo(p2.screenX, p2.screenY);
          ctx.stroke();
        }
      }

      // Row connections
      for (let r = 0; r < gridRows; r++) {
        for (let c = 0; c < gridCols - 1; c++) {
          const p1 = points[r][c];
          const p2 = points[r][c + 1];
          
          const opacity = Math.max(0, Math.min(0.09, (1 - (p1.depth + 300) / 700) * 0.09));
          ctx.strokeStyle = `rgba(${currentTheme.gridRow}, ${opacity})`;
          
          ctx.beginPath();
          ctx.moveTo(p1.screenX, p1.screenY);
          ctx.lineTo(p2.screenX, p2.screenY);
          ctx.stroke();
        }
      }

      // Draw dots
      for (let r = 0; r < gridRows; r++) {
        for (let c = 0; c < gridCols; c++) {
          const p = points[r][c];
          const opacity = Math.max(0, Math.min(0.2, (1 - (p.depth + 300) / 700) * 0.2));
          
          ctx.fillStyle = `rgba(${currentTheme.gridDot}, ${opacity})`;
          ctx.beginPath();
          ctx.arc(p.screenX, p.screenY, Math.max(0.5, 1.6 * p.scale), 0, 2 * Math.PI);
          ctx.fill();
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('theme-changed', handleThemeChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -1,
        pointerEvents: 'none'
      }}
    />
  );
}
