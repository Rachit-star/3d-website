declare module '*.glsl' {
  const value: string;
  export default value;
}

declare module '*.vert' {
  const value: string;
  export default value;
}

declare module '*.frag' {
  const value: string;
  export default value;
}

declare module 'postprocessing' {
  export const BlendFunction: {
    NORMAL: number;
    OVERLAY: number;
    ADD: number;
    SCREEN: number;
    [key: string]: number;
  };
}
