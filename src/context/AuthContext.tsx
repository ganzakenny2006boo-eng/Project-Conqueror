import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { BackendSession as Session, BackendUser as User } from '../lib/backendClient';
import { getBackendClient, NEON_CONFIG } from '../lib/backendClient';
import {
  checkIsActiveAdmin,
  checkIsAllowlistedAdminIdentity,
  checkHasMyProviderStaffInvitations,
  fetchCitizenProfile,
  ensureCitizenProfile,
  fetchProviderMemberships,
  fetchProviderOrganization,
  fetchOwnProviderApplication,
  resolveOwnAdminRole,
  fetchOwnLanguagePreference,
  saveOwnLanguagePreference,
} from '../services/supabaseService';
import type {
  AdminRole,
  CitizenRow,
  OrganizationMemberRow,
  OrganizationRow,
  ResolvedAccountKind,
} from '../types/database';
import { useLanguage } from './LanguageContext';

const RECOVERY_SESSION_KEY = 'pc_recovery_session_active';
const REGISTRATION_PENDING_KEY = 'pc_registration_incomplete';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  accountKind: ResolvedAccountKind;
  citizenProfile: CitizenRow | null;
  providerMemberships: OrganizationMemberRow[];
  activeProviderMembership: OrganizationMemberRow | null;
  providerOrganization: OrganizationRow | null;
  isActiveAdminFlag: boolean;
  mustChangeAdminPassword: boolean;
  adminRole: AdminRole | null;
  adminRoleError: string | null;
  isRecoverySession: boolean;
  isIncompleteRegistration: boolean;
  authError: string | null;
  refreshAccountRole: () => Promise<void>;
  markRecoverySession: (active: boolean) => void;
  markIncompleteRegistration: (pending: boolean) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setLanguage } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(NEON_CONFIG.isLiveEnabled);
  const [accountKind, setAccountKind] = useState<ResolvedAccountKind>('anonymous');
  const [citizenProfile, setCitizenProfile] = useState<CitizenRow | null>(null);
  const [providerMemberships, setProviderMemberships] = useState<OrganizationMemberRow[]>([]);
  const [providerOrganization, setProviderOrganization] = useState<OrganizationRow | null>(null);
  const [isActiveAdminFlag, setIsActiveAdminFlag] = useState(false);
  const [mustChangeAdminPassword, setMustChangeAdminPassword] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [adminRoleError, setAdminRoleError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const roleResolutionRef = useRef(0);

  const [isRecoverySession, setIsRecoverySession] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(RECOVERY_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [isIncompleteRegistration, setIsIncompleteRegistration] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(REGISTRATION_PENDING_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const markRecoverySession = useCallback((active: boolean) => {
    setIsRecoverySession(active);
    try {
      if (active) {
        window.sessionStorage.setItem(RECOVERY_SESSION_KEY, 'true');
      } else {
        window.sessionStorage.removeItem(RECOVERY_SESSION_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const markIncompleteRegistration = useCallback((pending: boolean) => {
    setIsIncompleteRegistration(pending);
    try {
      if (pending) {
        window.sessionStorage.setItem(REGISTRATION_PENDING_KEY, 'true');
      } else {
        window.sessionStorage.removeItem(REGISTRATION_PENDING_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const clearRoleState = useCallback(() => {
    setAccountKind('anonymous');
    setCitizenProfile(null);
    setProviderMemberships([]);
    setProviderOrganization(null);
    setIsActiveAdminFlag(false);
    setMustChangeAdminPassword(false);
    setAdminRole(null);
    setAdminRoleError(null);
  }, []);

  const resolveUserContext = useCallback(
    async (activeUser: User | null, recoveryActive: boolean, registrationPending: boolean) => {
      const resolutionId = ++roleResolutionRef.current;
      const isCurrentResolution = () => roleResolutionRef.current === resolutionId;

      if (!activeUser) {
        clearRoleState();
        setLoading(false);
        return;
      }

      if (recoveryActive) {
        clearRoleState();
        setAccountKind('recovery_session');
        setLoading(false);
        return;
      }

      setLoading(true);
      setAuthError(null);

      try {
        // 1. Recognise an allowlisted administrator who is still completing
        // mandatory password setup, without granting any privileged API access.
        const pendingAdminRes = await checkIsAllowlistedAdminIdentity();
        if (!isCurrentResolution()) return;
        if (pendingAdminRes.error) {
          clearRoleState();
          setAuthError(pendingAdminRes.error);
          setLoading(false);
          return;
        }
        if (pendingAdminRes.data === true) {
          const [otherProviderRes, otherCitizenRes, otherApplicationRes] = await Promise.all([
            fetchProviderMemberships(activeUser.id), fetchCitizenProfile(activeUser.id), fetchOwnProviderApplication(),
          ]);
          if (!isCurrentResolution()) return;
          if (otherProviderRes.error || otherCitizenRes.error || otherApplicationRes.error) {
            clearRoleState(); setAuthError('role_unverified'); setLoading(false); return;
          }
          if ((otherProviderRes.data?.length ?? 0) > 0 || otherCitizenRes.data || otherApplicationRes.data) {
            clearRoleState(); setAuthError('role_conflict'); setLoading(false); return;
          }
          const roleRes = await resolveOwnAdminRole(activeUser.id);
          if (!isCurrentResolution()) return;
          setIsActiveAdminFlag(false);
          setMustChangeAdminPassword(true);
          setAdminRole(roleRes.data ?? 'super_admin');
          setAdminRoleError(roleRes.error);
          setAccountKind('admin');
          setCitizenProfile(null);
          setProviderMemberships([]);
          setProviderOrganization(null);
          setLoading(false);
          return;
        }

        // 2. Check active administrator status. The database allowlist and
        // completed password-setup state are enforced inside this RPC.
        const adminFlagRes = await checkIsActiveAdmin();
        if (!isCurrentResolution()) return;
        if (adminFlagRes.error) {
          clearRoleState();
          setAuthError(adminFlagRes.error);
          setLoading(false);
          return;
        }

        if (adminFlagRes.data === true) {
          const [otherProviderRes, otherCitizenRes, otherApplicationRes] = await Promise.all([
            fetchProviderMemberships(activeUser.id), fetchCitizenProfile(activeUser.id), fetchOwnProviderApplication(),
          ]);
          if (!isCurrentResolution()) return;
          if (otherProviderRes.error || otherCitizenRes.error || otherApplicationRes.error) {
            clearRoleState(); setAuthError('role_unverified'); setLoading(false); return;
          }
          if ((otherProviderRes.data?.length ?? 0) > 0 || otherCitizenRes.data || otherApplicationRes.data) {
            clearRoleState(); setAuthError('role_conflict'); setLoading(false); return;
          }
          setIsActiveAdminFlag(true);
          setMustChangeAdminPassword(false);
          const roleRes = await resolveOwnAdminRole(activeUser.id);
          if (!isCurrentResolution()) return;
          if (roleRes.error) {
            setAdminRole(null);
            setAdminRoleError(roleRes.error);
          } else {
            setAdminRole(roleRes.data);
            setAdminRoleError(roleRes.data ? null : 'role_unverified');
          }
          setAccountKind('admin');
          setCitizenProfile(null);
          setProviderMemberships([]);
          setProviderOrganization(null);
          setLoading(false);
          return;
        }

        // 2. Check active Support Provider membership next
        const memberRes = await fetchProviderMemberships(activeUser.id);
        if (!isCurrentResolution()) return;
        if (memberRes.error) {
          clearRoleState();
          setAuthError(memberRes.error);
          setLoading(false);
          return;
        }

        if (memberRes.data && memberRes.data.length > 0) {
          const activeMemberships = memberRes.data.filter((membership) => membership.active);
          if (activeMemberships.length === 0) {
            const [citizenIdentity, providerApplication] = await Promise.all([fetchCitizenProfile(activeUser.id), fetchOwnProviderApplication()]);
            if (!isCurrentResolution()) return;
            if (citizenIdentity.error || providerApplication.error) { clearRoleState(); setAuthError(citizenIdentity.error ?? providerApplication.error); setLoading(false); return; }
            if (citizenIdentity.data || (providerApplication.data && ['pending', 'rejected'].includes(providerApplication.data.application_status))) { clearRoleState(); setAuthError('role_conflict'); setLoading(false); return; }
            setProviderMemberships([]); setProviderOrganization(null); setCitizenProfile(null);
            setAccountKind('provider_suspended'); setIsActiveAdminFlag(false); setAdminRole(null);
            setLoading(false); return;
          }
          const [citizenIdentity, providerApplication] = await Promise.all([fetchCitizenProfile(activeUser.id), fetchOwnProviderApplication()]);
          if (!isCurrentResolution()) return;
          if (citizenIdentity.error || providerApplication.error) { clearRoleState(); setAuthError(citizenIdentity.error ?? providerApplication.error); setLoading(false); return; }
          if (citizenIdentity.data || (providerApplication.data && ['pending', 'rejected'].includes(providerApplication.data.application_status))) { clearRoleState(); setAuthError('role_conflict'); setLoading(false); return; }
          const primaryMembership = activeMemberships[0];
          setProviderMemberships(activeMemberships);
          const orgRes = await fetchProviderOrganization(primaryMembership.organization_id);
          if (!isCurrentResolution()) return;
          // An active membership alone is not enough to establish a usable
          // provider identity. Fail closed if its organisation cannot be read
          // or no longer exists; do not expose a partially resolved portal.
          if (orgRes.error || !orgRes.data) {
            clearRoleState();
            setAuthError(orgRes.error ?? 'role_unverified');
            setLoading(false);
            return;
          }
          setProviderOrganization(orgRes.data);
          setAccountKind('provider');
          setCitizenProfile(null);
          setIsActiveAdminFlag(false);
          setAdminRole(null);
          setLoading(false);
          return;
        }

        // 3. Check for an invitation that the signed-in user must explicitly accept.
        const providerInvitationRes = await checkHasMyProviderStaffInvitations();
        if (!isCurrentResolution()) return;
        if (providerInvitationRes.error) {
          clearRoleState();
          setAuthError(providerInvitationRes.error);
          setLoading(false);
          return;
        }
        if (providerInvitationRes.data === true) {
          const citizenIdentity = await fetchCitizenProfile(activeUser.id);
          if (!isCurrentResolution()) return;
          if (citizenIdentity.error) { clearRoleState(); setAuthError(citizenIdentity.error); setLoading(false); return; }
          if (citizenIdentity.data) { clearRoleState(); setAuthError('role_conflict'); setLoading(false); return; }
          clearRoleState();
          setCitizenProfile(null);
          setAccountKind('provider_invitation_pending');
          setIsActiveAdminFlag(false);
          setAdminRole(null);
          setLoading(false);
          return;
        }

        // 4. Check Citizen profile
        const citizenRes = await fetchCitizenProfile(activeUser.id);
        if (!isCurrentResolution()) return;
        if (citizenRes.error) {
          clearRoleState();
          setAuthError(citizenRes.error);
          setLoading(false);
          return;
        }

        if (citizenRes.data) {
          const ownApplication = await fetchOwnProviderApplication();
          if (!isCurrentResolution()) return;
          if (ownApplication.error) { clearRoleState(); setAuthError(ownApplication.error); setLoading(false); return; }
          if (ownApplication.data) { clearRoleState(); setAuthError('role_conflict'); setLoading(false); return; }
          setCitizenProfile(citizenRes.data);
          if (registrationPending) {
            setAccountKind('incomplete_registration');
          } else {
            setAccountKind('citizen');
          }
          setLoading(false);
          return;
        }

        // Provider applicants remain non-privileged until approved by an administrator.
        const accountType = String(activeUser.user_metadata?.account_type ?? '');
        if (accountType === 'provider_applicant') {
          const applicationRes = await fetchOwnProviderApplication();
          if (!isCurrentResolution()) return;
          if (applicationRes.error) { clearRoleState(); setAuthError(applicationRes.error); setLoading(false); return; }
          if (!applicationRes.data) { clearRoleState(); setAccountKind('unassigned'); setLoading(false); return; }
          setCitizenProfile(null); setProviderMemberships([]); setProviderOrganization(null);
          const applicationStatus = applicationRes.data.application_status;
          setAccountKind(applicationStatus === 'pending' ? 'provider_applicant' : applicationStatus === 'rejected' ? 'provider_application_rejected' : 'provider_application_approved');
          setIsActiveAdminFlag(false); setMustChangeAdminPassword(false); setAdminRole(null); setLoading(false); return;
        }
        // New citizen OAuth/email registrations are provisioned automatically.
        // Administrator and provider memberships were checked above and always win.
        const shouldProvisionCitizen = accountType === 'citizen';
        if (shouldProvisionCitizen) {
          const metadata = activeUser.user_metadata ?? {};
          const emailName = activeUser.email?.split('@')[0]?.replace(/[._-]+/g, ' ').trim();
          const fullName = String(metadata.full_name ?? metadata.name ?? emailName ?? 'Citizen').trim();
          const language = String(metadata.preferred_language ?? 'en');
          const district = metadata.district ? String(metadata.district) : null;
          const profileRes = await ensureCitizenProfile({
            id: activeUser.id,
            full_name: fullName || 'Citizen',
            preferred_language: ['en', 'rw', 'fr'].includes(language) ? language : 'en',
            district,
          });
          if (!isCurrentResolution()) return;
          if (profileRes.error || !profileRes.data) {
            setCitizenProfile(null);
            setAccountKind('unassigned');
            setAuthError(profileRes.error ?? 'unavailable');
            setLoading(false);
            return;
          }
          setCitizenProfile(profileRes.data);
          setAccountKind('citizen');
          setLoading(false);
          return;
        }

        // 4. Authenticated without a completed profile/role (only when all checks succeeded with null/empty)
        setCitizenProfile(null);
        setAccountKind(registrationPending ? 'incomplete_registration' : 'unassigned');
      } catch {
        if (isCurrentResolution()) {
          setAuthError('unavailable');
          clearRoleState();
        }
      } finally {
        if (isCurrentResolution()) setLoading(false);
      }
    },
    [clearRoleState, setLanguage]
  );

  const refreshAccountRole = useCallback(async () => {
    const client = getBackendClient();
    if (!client) {
      clearRoleState();
      setAuthError('unavailable');
      setLoading(false);
      return;
    }
    // Read the authenticated user from Neon directly. React state updates from
    // onAuthStateChange are asynchronous, so the captured user can still be the
    // previous anonymous account immediately after sign-in.
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user) {
      clearRoleState();
      setAuthError('unavailable');
      setLoading(false);
      return;
    }
    setUser(data.user);
    await resolveUserContext(data.user, isRecoverySession, isIncompleteRegistration);
  }, [clearRoleState, isRecoverySession, isIncompleteRegistration, resolveUserContext]);

  useEffect(() => {
    const client = getBackendClient();
    if (!client) {
      setLoading(false);
      setAccountKind('anonymous');
      return;
    }

    let mounted = true;

    client.auth.getSession().then(({ data, error }: { data: { session: Session | null }; error: unknown }) => {
      if (!mounted) return;
      if (error) {
        setAuthError('unavailable');
        setLoading(false);
        return;
      }
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);
      resolveUserContext(data.session?.user ?? null, isRecoverySession, isIncompleteRegistration);
    });

    const { data: listener } = client.auth.onAuthStateChange((event: string, nextSession: Session | null) => {
      if (!mounted) return;
      const nextRecovery = event === 'PASSWORD_RECOVERY' ? true : isRecoverySession;
      if (event === 'PASSWORD_RECOVERY') {
        markRecoverySession(true);
      }
      if (event === 'SIGNED_OUT') {
        markRecoverySession(false);
        markIncompleteRegistration(false);
      }
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);

      // Supabase auth callbacks run while its auth lock is held. Defer role
      // lookups so RPC/PostgREST calls cannot deadlock against that lock.
      window.setTimeout(() => {
        if (mounted) {
          void resolveUserContext(nextSession?.user ?? null, nextRecovery, isIncompleteRegistration);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [isIncompleteRegistration, isRecoverySession, markIncompleteRegistration, markRecoverySession, resolveUserContext]);


  // Restore the account-wide preference for every role. A previously selected
  // browser preference is migrated once when no server preference exists.
  useEffect(() => {
    if (!user?.id || loading || isRecoverySession) return;
    let cancelled = false;
    const restorePreference = async () => {
      const storedChoice = (() => {
        try {
          return window.localStorage.getItem('project_conqueror_language');
        } catch {
          return null;
        }
      })();
      const explicitChoice = (() => {
        try {
          return window.localStorage.getItem('project_conqueror_language_selected') === 'true';
        } catch {
          return false;
        }
      })();
      const localLanguage = storedChoice === 'rw' || storedChoice === 'fr' || storedChoice === 'en' ? storedChoice : 'en';
      const saved = await fetchOwnLanguagePreference();
      if (cancelled) return;
      if (explicitChoice) {
        const result = await saveOwnLanguagePreference(localLanguage);
        if (!cancelled && result.error) return;
        return;
      }
      if (saved.data) {
        setLanguage(saved.data);
        return;
      }
      const legacyLanguage = citizenProfile?.preferred_language;
      const initialLanguage = legacyLanguage === 'rw' || legacyLanguage === 'fr' || legacyLanguage === 'en'
        ? legacyLanguage
        : localLanguage;
      setLanguage(initialLanguage);
      await saveOwnLanguagePreference(initialLanguage);
    };
    void restorePreference();
    return () => { cancelled = true; };
  }, [user?.id, loading, isRecoverySession, citizenProfile?.preferred_language, setLanguage]);

  const signOut = useCallback(async () => {
    const client = getBackendClient();
    if (client) {
      await client.auth.signOut();
    }
    markRecoverySession(false);
    markIncompleteRegistration(false);
    setSession(null);
    setUser(null);
    clearRoleState();
  }, [clearRoleState, markIncompleteRegistration, markRecoverySession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        accountKind,
        citizenProfile,
        providerMemberships,
        activeProviderMembership: providerMemberships[0] ?? null,
        providerOrganization,
        isActiveAdminFlag,
        mustChangeAdminPassword,
        adminRole,
        adminRoleError,
        isRecoverySession,
        isIncompleteRegistration,
        authError,
        refreshAccountRole,
        markRecoverySession,
        markIncompleteRegistration,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
