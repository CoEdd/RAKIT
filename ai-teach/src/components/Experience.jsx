"use client";
import { useAITeacher } from "@/hooks/useAITeacher";
import {
  CameraControls,
  Environment,
  Float,
  Gltf,
  Html,
  Loader,
  useGLTF,
} from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Leva, button, useControls } from "leva";
import { Suspense, useEffect, useRef, useState } from "react";
import { degToRad } from "three/src/math/MathUtils";
import { BoardSettings } from "./BoardSettings";
import { MessagesList } from "./MessagesList";
import { ParameterPanel } from "./ParameterPanel";
import { Teacher } from "./Teacher";
import { TypingBox } from "./TypingBox";
import { EndSessionModal } from "./EndSessionModal";
import { LogOut } from "lucide-react";

const itemPlacement = {
  default: {
    classroom: {
      position: [0.3, -1.7, -2],
    },
    teacher: {
      position: [-1, -1.7, -3],
    },
    board: {
      position: [0.55, 0.382, -6],
    },
    parameterPanel: {
      position: [2.1, 0.29, -4],
      rotation: [0, degToRad(-10), 0],
      distanceFactor: 1.5,
    },
  },
  alternative: {
    classroom: {
      position: [0.3, -1.7, -1.5],
      rotation: [0, degToRad(-90), 0],
      scale: 0.4,
    },
    teacher: { position: [-1, -1.7, -3] },
    board: { position: [1.4, 0.84, -8] },
    parameterPanel: {
      position: [1.8, 1.4, -5.2],
      rotation: [0, degToRad(-15), 0],
      distanceFactor: 1.8,
    },
  },
};

export const Experience = () => {
  const teacher = useAITeacher((state) => state.teacher);
  const classroom = useAITeacher((state) => state.classroom);
  const overlayActive = useAITeacher((state) => state.overlayActive);
  const completeSession = useAITeacher((state) => state.completeSession);
  const sessionId = useAITeacher((state) => state.sessionId);

  const [showEndModal, setShowEndModal] = useState(false);
  const [endSessionData, setEndSessionData] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);

  const handleEndSession = async () => {
    setIsCompleting(true);
    const data = await completeSession();
    if (data) {
      setEndSessionData(data);
    }
    setIsCompleting(false);
  };

  const handleCloseModal = () => {
    setShowEndModal(false);
    setEndSessionData(null);
  };

  // Apply blur effect when modal is open
  const canvasWrapperClasses = `absolute inset-0 transition-all duration-300 ease-out ${
    showEndModal
      ? "pointer-events-none filter blur-md scale-[0.98]"
      : "pointer-events-auto"
  }`;

  const uiWrapperClasses = `z-10 md:justify-center fixed bottom-4 left-4 right-4 flex gap-3 flex-wrap justify-stretch transition-all duration-300 ease-out ${
    showEndModal ? "filter blur-sm opacity-50 pointer-events-none" : ""
  }`;

  return (
    <>
      <div className={uiWrapperClasses}>
        <TypingBox />
      </div>

      {/* End Session Button - Bottom Right */}
      {sessionId && !overlayActive && !showEndModal && (
        <button
          onClick={() => setShowEndModal(true)}
          className="fixed bottom-4 right-4 z-20 flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-lg transition-all duration-200 text-sm font-medium group"
          title="End Session"
        >
          <LogOut className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          <span className="hidden sm:inline">End Session</span>
        </button>
      )}

      {/* End Session Modal */}
      <EndSessionModal
        isOpen={showEndModal}
        onClose={handleCloseModal}
        onConfirm={handleEndSession}
        onContinue={handleCloseModal}
        sessionData={endSessionData?.sessionData}
        qrCodeUrl={endSessionData?.qrCodeUrl}
        appointmentUrl={endSessionData?.appointmentUrl}
      />

      <div className={canvasWrapperClasses}>
        <Leva hidden />
        <Loader />
      <Canvas
        camera={{
          position: [0, 0, 0.0001],
          fov: 50,  
        }}
      >
        <CameraManager />

        <Suspense>
          {!overlayActive && (
            <WorldParameterPanel classroom={classroom} />
          )}
          <Float speed={0.5} floatIntensity={0.2} rotationIntensity={0.1}>
            <Html
              transform
              {...itemPlacement[classroom].board}
              distanceFactor={1}
            >
              <MessagesList />
              <BoardSettings />
            </Html>
            <Environment preset="sunset" />
            <ambientLight intensity={0.8} color="pink" />

            <Gltf
              src={`/models/classroom_${classroom}.glb`}
              {...itemPlacement[classroom].classroom}
            />
            <Teacher
              teacher={teacher}
              key={teacher}
              {...itemPlacement[classroom].teacher}
              scale={1.5}
              rotation-y={degToRad(20)}
            />
          </Float>
        </Suspense>
      </Canvas>
      </div>
    </>
  );
};

const WorldParameterPanel = ({ classroom }) => {
  const placement = itemPlacement[classroom]?.parameterPanel;

  if (!placement) {
    return null;
  }

  const { position, rotation, distanceFactor } = placement;

  return (
    <group position={position} rotation={rotation}>
      <Html
        transform
        occlude
        distanceFactor={distanceFactor}
      >
        <ParameterPanel />
      </Html>
    </group>
  );
};

const CAMERA_POSITIONS = {
  default: [0, 6.123233995736766e-21, 0.0001],
  loading: [
    0.00002621880610890309, 0.00000515037441056466, 0.00009636414192870058,
  ],
  speaking: [0, -1.6481333940859815e-7, 0.00009999846226827279],
};

const CAMERA_ZOOMS = {
  default: 1,
  loading: 1.2,
  speaking: 1.6,
};

const CameraManager = () => {
  const controls = useRef();
  const loading = useAITeacher((state) => state.loading);
  const currentMessage = useAITeacher((state) => state.currentMessage);

  useEffect(() => {
    if (loading) {
      controls.current?.setPosition(...CAMERA_POSITIONS.loading, true);
      controls.current?.zoomTo(CAMERA_ZOOMS.loading, true);
    } else if (currentMessage) {
      controls.current?.setPosition(...CAMERA_POSITIONS.speaking, true);
      controls.current?.zoomTo(CAMERA_ZOOMS.speaking, true);
    } else {
      controls.current?.setPosition(...CAMERA_POSITIONS.default, true);
      controls.current?.zoomTo(CAMERA_ZOOMS.default, true);
    }
  }, [loading, currentMessage]);

  useControls("Helper", {
    getCameraPosition: button(() => {
      const position = controls.current.getPosition();
      const zoom = controls.current.camera.zoom;
      console.log([...position], zoom);
    }),
  });

  return (
    <CameraControls
      ref={controls}
      minZoom={1}
      maxZoom={3}
      polarRotateSpeed={-0.3} // REVERSE FOR NATURAL EFFECT
      azimuthRotateSpeed={-0.3} // REVERSE FOR NATURAL EFFECT
      mouseButtons={{
        left: 1, //ACTION.ROTATE
        wheel: 16, //ACTION.ZOOM
      }}
      touches={{
        one: 32, //ACTION.TOUCH_ROTATE
        two: 512, //ACTION.TOUCH_ZOOM
      }}
    />
  );
};

useGLTF.preload("/models/classroom_default.glb");
useGLTF.preload("/models/classroom_alternative.glb");
