// react-native stand-in so src/chapters.ts (which imports the theme) bundles for the web.
export const Platform={OS:'web',select:o=>o.web??o.default};export const useColorScheme=()=>'light';
