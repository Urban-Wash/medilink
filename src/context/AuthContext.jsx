import { createContext, useContext, useState, useEffect } from 'react';
import { supabase, getCurrentUser, getUserRole, checkVerificationStatus } from '../lib/supabase';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState('public');
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadUserRoleAndVerification(session.user);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          await loadUserRoleAndVerification(session.user);
        } else {
          setRole('public');
          setVerificationStatus(null);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const loadUserRoleAndVerification = async (currentUser) => {
    try {
      const userRole = await getUserRole();
      setRole(userRole);
      
      if (userRole === 'wholesaler' || userRole === 'retailer') {
        const status = await checkVerificationStatus(userRole);
        setVerificationStatus(status);
      } else {
        setVerificationStatus(null);
      }
    } catch (error) {
      console.error('Error loading user role:', error);
      setRole('public');
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email, password, role, profileData) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) return { error };

    // Create profile based on role
    const table = role === 'wholesaler' ? 'wholesalers' : 'retailers';
    const { error: profileError } = await supabase.from(table).insert({
      user_id: data.user.id,
      ...profileData,
    });

    if (profileError) {
      await supabase.auth.admin.deleteUser(data.user.id);
      return { error: profileError };
    }

    return { data };
  };

  const signIn = async (email, password) => {
    return await supabase.auth.signInWithPassword({ email, password });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setRole('public');
    setVerificationStatus(null);
  };

  const value = {
    user,
    role,
    verificationStatus,
    loading,
    signUp,
    signIn,
    signOut,
    isVerified: verificationStatus === 'verified',
    isPending: verificationStatus === 'pending',
    isRejected: verificationStatus === 'rejected',
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
