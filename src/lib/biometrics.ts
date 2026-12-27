import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const keyFor = (id: string) => 'calendar-biometric-lock.' + id;
export function useBiometricLock(userId: string | null) {
  const [capability, setCapability] = useState({available:false, label:'Biometrics', reason:''});
  const [gate, setGate] = useState<{id:string|null; enabled:boolean; locked:boolean}>({id:null,enabled:false,locked:false});
  const [busy, setBusy] = useState(false);
  const [error,setError] = useState('');
  const pending = useRef(false);
  const passwordReset = useRef<string|null>(null);
  const currentUser = useRef(userId);
  currentUser.current = userId;
  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web') return;
    void (async () => {
      try {
        const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
        const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
        const label = Platform.OS === 'ios' ? (face ? 'Face ID' : 'Touch ID') : 'Biometrics';
        if (Platform.OS === 'ios' && face && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
          if (active) setCapability({available:false,label,reason:'Face ID requires a dedicated iOS build. Continue with email and password in Expo Go.'});
          return;
        }
        const available = await LocalAuthentication.hasHardwareAsync() && await LocalAuthentication.isEnrolledAsync();
        if (active) setCapability({available,label,reason:available?'':'Set up biometrics in your device settings first.'});
      } catch {
        if (active) setCapability({available:false,label:'Biometrics',reason:'Biometrics are unavailable on this device.'});
      }
    })();
    return () => {active = false;};
  }, []);
  useEffect(() => {
    let active = true;
    setError('');
    if (!userId) {passwordReset.current=null;setGate({id:null,enabled:false,locked:false});return;}
    SecureStore.getItemAsync(keyFor(userId)).then(value => {
      if(active) {const enabled=value==='1' && passwordReset.current!==userId;setGate({id:userId,enabled,locked:enabled});}
    }).catch(() => {
      // Fail closed on storage errors. Password sign-in remains available through sign-out.
      if(active) {setGate({id:userId,enabled:true,locked:true});setError('Could not read the lock setting. Sign out and sign in again to recover.');}
    });
    return () => {active=false;};
  }, [userId]);
  useEffect(() => {
    if (!gate.enabled || gate.id !== userId) return;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') setGate(g => ({...g,locked:true}));
    });
    return () => sub.remove();
  }, [gate.enabled, gate.id, userId]);

  const authenticate = async (enable: boolean) => {
    if (!userId || !capability.available || pending.current || gate.id !== userId) return;
    const id = userId;
    pending.current = true;
    setBusy(true);setError('');
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: enable ? 'Enable biometric unlock' : 'Unlock Universal Calendar',
        cancelLabel:'Cancel', disableDeviceFallback:true, fallbackLabel:'', biometricsSecurityLevel:'strong',
      });
      if (!result.success) {setError('Authentication was not completed. Try again or sign in with your password.');return;}
      if (currentUser.current !== id) return;
      if (enable) {await SecureStore.setItemAsync(keyFor(id),'1');passwordReset.current=null;}
      if (currentUser.current === id) setGate({id,enabled:true,locked:AppState.currentState==='background'});
    } catch {setError('Biometric authentication is unavailable. Try again or use your password.');}
    finally {pending.current=false;setBusy(false);}
  };
  const disable = async () => {
    if (!userId || gate.id!==userId || gate.locked || pending.current) return;
    try {
      await SecureStore.deleteItemAsync(keyFor(userId));
      if(currentUser.current===userId) setGate({id:userId,enabled:false,locked:false});
    } catch {setError('Could not disable the lock. Try again.');}
  };
  // Explicit password login clears the device preference only after successful Supabase authentication.
  const passwordVerified = async (id:string) => {
    passwordReset.current=id;
    await SecureStore.deleteItemAsync(keyFor(id));
    if(currentUser.current===id) setGate({id,enabled:false,locked:false});
  };
  return {...capability, ready:gate.id===userId, enabled:gate.id===userId&&gate.enabled,
    locked:gate.id!==userId||gate.locked, busy,error, authenticate,disable,passwordVerified};
}
