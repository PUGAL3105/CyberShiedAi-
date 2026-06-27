import React, { useRef, useEffect } from 'react';

export default function ThreeDLogo({ width = 40, height = 40 }) {
  const canvasRef = useRef(null);
  const themeRef = useRef({
    gridCol: localStorage.getItem('theme_grid_col') || '0, 212, 255',
    gridRow: localStorage.getItem('theme_grid_row') || '139, 92, 246',
    gridDot: localStorage.getItem('theme_grid_dot') || '0, 212, 255'
  });

  useEffect(() => {
    const handleThemeChange = () => {
      themeRef.current = {
        gridCol: localStorage.getItem('theme_grid_col') || '0, 212, 255',
        gridRow: localStorage.getItem('theme_grid_row') || '139, 92, 246',
        gridDot: localStorage.getItem('theme_grid_dot') || '0, 212, 255'
      };
    };

    window.addEventListener('theme-changed', handleThemeChange);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let angleX = 0.01;
    let angleY = 0.01;
    let mouseX = 0;
    let mouseY = 0;
    
    // Set canvas resolution for crisp lines
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    
    // Generate 3D points for a sphere
    const points = [];
    const numLatitudes = 7;
    const numLongitudes = 10;
    const radius = Math.min(width, height) * 0.4;
    
    for (let i = 0; i < numLatitudes; i++) {
      const lat = (Math.PI / (numLatitudes - 1)) * i - Math.PI / 2;
      for (let j = 0; j < numLongitudes; j++) {
        const lon = (2 * Math.PI / numLongitudes) * j;
        const x = radius * Math.cos(lat) * Math.cos(lon);
        const y = radius * Math.sin(lat);
        const z = radius * Math.cos(lat) * Math.sin(lon);
        points.push({ x, y, z, latIndex: i, lonIndex: j });
      }
    }
    
    // Track mouse
    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = (e.clientX - rect.left - width / 2) / (width / 2);
      mouseY = (e.clientY - rect.top - height / 2) / (height / 2);
    };

    const handleMouseLeave = () => {
      mouseX = 0;
      mouseY = 0;
    };

    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseleave', handleMouseLeave);

    const rotateX = (point, rad) => {
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const y = point.y * cos - point.z * sin;
      const z = point.y * sin + point.z * cos;
      return { ...point, y, z };
    };

    const rotateY = (point, rad) => {
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const x = point.x * cos + point.z * sin;
      const z = -point.x * sin + point.z * cos;
      return { ...point, x, z };
    };

    const rotateZ = (point, rad) => {
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const x = point.x * cos - point.y * sin;
      const y = point.x * sin + point.y * cos;
      return { ...point, x, y };
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      
      const currentTheme = themeRef.current;
      
      // Calculate rotation speed based on idle speed + mouse interaction offsets
      const speedX = 0.005 + mouseY * 0.02;
      const speedY = 0.008 + mouseX * 0.03;
      
      angleX += speedX;
      angleY += speedY;

      // Transform and project points
      const transformedPoints = points.map(p => {
        let pt = rotateY(p, angleY);
        pt = rotateX(pt, angleX);
        pt = rotateZ(pt, 0.05); // slight aesthetic tilt
        
        const focalLength = radius * 2.5;
        const scale = focalLength / (focalLength + pt.z);
        const projX = pt.x * scale + width / 2;
        const projY = pt.y * scale + height / 2;
        return { ...pt, projX, projY, scale };
      });

      // Draw wireframe lines
      ctx.strokeStyle = `rgba(${currentTheme.gridCol}, 0.25)`;
      ctx.lineWidth = 1;

      // Draw Latitudes
      for (let i = 0; i < numLatitudes; i++) {
        ctx.beginPath();
        for (let j = 0; j < numLongitudes; j++) {
          const idx = i * numLongitudes + j;
          const nextIdx = i * numLongitudes + ((j + 1) % numLongitudes);
          const p1 = transformedPoints[idx];
          const p2 = transformedPoints[nextIdx];
          
          if (p1.z > -radius * 1.5 && p2.z > -radius * 1.5) {
            ctx.moveTo(p1.projX, p1.projY);
            ctx.lineTo(p2.projX, p2.projY);
          }
        }
        ctx.stroke();
      }

      // Draw Longitudes
      ctx.strokeStyle = `rgba(${currentTheme.gridRow}, 0.15)`;
      for (let j = 0; j < numLongitudes; j++) {
        ctx.beginPath();
        for (let i = 0; i < numLatitudes - 1; i++) {
          const idx = i * numLongitudes + j;
          const nextIdx = (i + 1) * numLongitudes + j;
          const p1 = transformedPoints[idx];
          const p2 = transformedPoints[nextIdx];
          
          if (p1.z > -radius * 1.5 && p2.z > -radius * 1.5) {
            ctx.moveTo(p1.projX, p1.projY);
            ctx.lineTo(p2.projX, p2.projY);
          }
        }
        ctx.stroke();
      }

      // Draw vertices with depth-based sizing and shading
      transformedPoints.forEach(p => {
        const alpha = Math.max(0.1, (radius - p.z) / (2 * radius));
        ctx.beginPath();
        ctx.arc(p.projX, p.projY, Math.max(1, 2.2 * p.scale), 0, 2 * Math.PI);
        
        // Highlight custom sentinel alert nodes (green / pink)
        if (p.latIndex === 3 && p.lonIndex === 4) {
          ctx.fillStyle = `rgba(0, 230, 118, ${alpha})`;
        } else if (p.latIndex === 2 && p.lonIndex === 7) {
          ctx.fillStyle = `rgba(255, 51, 102, ${alpha})`;
        } else {
          ctx.fillStyle = `rgba(${currentTheme.gridDot}, ${alpha})`;
        }
        ctx.fill();
      });

      // Draw outer orbiting ring
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${currentTheme.gridCol}, 0.35)`;
      ctx.lineWidth = 1;
      
      const numRingPoints = 40;
      const ringRadius = radius * 1.25;
      let first = true;
      for (let i = 0; i <= numRingPoints; i++) {
        const theta = (2 * Math.PI / numRingPoints) * i;
        let ringPt = {
          x: ringRadius * Math.cos(theta),
          y: 0,
          z: ringRadius * Math.sin(theta)
        };
        ringPt = rotateY(ringPt, -angleY * 0.8);
        ringPt = rotateX(ringPt, 0.4);
        
        const focalLength = radius * 2.5;
        const scale = focalLength / (focalLength + ringPt.z);
        const rx = ringPt.x * scale + width / 2;
        const ry = ringPt.y * scale + height / 2;
        
        if (first) {
          ctx.moveTo(rx, ry);
          first = false;
        } else {
          ctx.lineTo(rx, ry);
        }
      }
      ctx.stroke();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('theme-changed', handleThemeChange);
    };
  }, [width, height]);

  return (
    <canvas 
      ref={canvasRef} 
      style={{ 
        width: `${width}px`, 
        height: `${height}px`,
        cursor: 'pointer',
        display: 'block'
      }} 
    />
  );
}
