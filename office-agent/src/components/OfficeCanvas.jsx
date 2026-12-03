import { useEffect, useRef } from 'react';
import { OfficeScene } from '../office/OfficeScene.js';

export default function OfficeCanvas({ data, onSelect, onScene }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const selectRef = useRef(onSelect);
  const sceneCallbackRef = useRef(onScene);

  selectRef.current = onSelect;
  sceneCallbackRef.current = onScene;

  useEffect(() => {
    const scene = new OfficeScene(containerRef.current, {
      onSelect: (agent) => selectRef.current?.(agent),
    });
    sceneRef.current = scene;
    sceneCallbackRef.current?.(scene);
    if (data) scene.setData(data);
    return () => {
      sceneCallbackRef.current?.(null);
      scene.dispose();
      sceneRef.current = null;
    };
    // Scene is created once; live data is pushed through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (data) sceneRef.current?.setData(data);
  }, [data]);

  return (
    <div className="office-stage" ref={containerRef}>
      <div className="stage-hint">
        <span className="mouse-icon" aria-hidden="true" />
        Drag untuk memutar · scroll untuk zoom · klik agent
      </div>
    </div>
  );
}
