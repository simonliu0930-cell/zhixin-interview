import { createContext, useContext } from 'react';

export interface AccountIdentity {
  name: string;
  role: string;
  schoolName: string;
  accountId: number;
  isSuper: number;
  userType: number;
  loaded: boolean;
}

export const initialAccountIdentity: AccountIdentity = {
  name: '当前账号',
  role: '账户',
  schoolName: '',
  accountId: 0,
  isSuper: 2,
  userType: 0,
  loaded: false,
};

const AccountIdentityContext = createContext<AccountIdentity>(initialAccountIdentity);

export const AccountIdentityProvider = AccountIdentityContext.Provider;

/** 读取演示教师身份。 */
export function useAccountIdentity() {
  return useContext(AccountIdentityContext);
}
