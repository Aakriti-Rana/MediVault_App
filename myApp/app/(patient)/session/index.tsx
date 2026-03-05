import { Redirect } from 'expo-router';

/** Redirect bare /session → /sessions tab */
export default function SessionIndex() {
  return <Redirect href="/(patient)/sessions" />;
}
