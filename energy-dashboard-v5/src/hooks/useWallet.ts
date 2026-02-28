import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { ANVIL_NETWORK, ANVIL_CHAIN_ID, CONTRACT_ADDRESS, CONTRACT_ABI } from '../api/contract';

export type WalletStatus =
  | 'not_installed'   // MetaMask no está instalado
  | 'disconnected'    // Instalado pero sin conectar
  | 'connecting'      // Esperando aprobación del usuario
  | 'wrong_network'   // Conectado pero red incorrecta
  | 'connected';      // Listo para firmar

export interface WalletState {
  status:   WalletStatus;
  address:  string | null;
  chainId:  number | null;
  balance:  string | null;   // ETH formateado
  error:    string | null;
}

declare global {
  interface Window {
    ethereum?: any;
  }
}

function getProvider(): ethers.BrowserProvider | null {
  if (typeof window === 'undefined' || !window.ethereum) return null;
  return new ethers.BrowserProvider(window.ethereum);
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletState>({
    status:  typeof window !== 'undefined' && window.ethereum ? 'disconnected' : 'not_installed',
    address: null,
    chainId: null,
    balance: null,
    error:   null,
  });

  // ─── Actualizar balance ───────────────────────────────────────
  const refreshBalance = useCallback(async (address: string) => {
    const provider = getProvider();
    if (!provider || !address) return;
    try {
      const bal = await provider.getBalance(address);
      setWallet(prev => ({ ...prev, balance: parseFloat(ethers.formatEther(bal)).toFixed(4) }));
    } catch { /* silencioso */ }
  }, []);

  // ─── Conectar wallet ──────────────────────────────────────────
  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setWallet(prev => ({ ...prev, status: 'not_installed' }));
      return;
    }

    setWallet(prev => ({ ...prev, status: 'connecting', error: null }));

    try {
      const provider = getProvider()!;

      // Solicitar acceso a cuentas
      const accounts: string[] = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (!accounts.length) throw new Error('No se seleccionó ninguna cuenta');

      const address = accounts[0].toLowerCase();
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      if (chainId !== ANVIL_CHAIN_ID) {
        setWallet({ status: 'wrong_network', address, chainId, balance: null, error: null });
        return;
      }

      const bal = await provider.getBalance(address);
      setWallet({
        status:  'connected',
        address,
        chainId,
        balance: parseFloat(ethers.formatEther(bal)).toFixed(4),
        error:   null,
      });
    } catch (err: any) {
      const msg = err?.code === 4001
        ? 'Conexión rechazada por el usuario'
        : err?.message ?? 'Error al conectar';
      setWallet(prev => ({ ...prev, status: 'disconnected', error: msg }));
    }
  }, []);

  // ─── Cambiar a red Anvil ──────────────────────────────────────
  const switchToAnvil = useCallback(async () => {
    if (!window.ethereum) return;
    try {
      // Intentar cambiar a la red si ya existe en MetaMask
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: ANVIL_NETWORK.chainId }],
      });
    } catch (switchErr: any) {
      // Error 4902 = la red no existe aún en MetaMask → añadirla
      if (switchErr?.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [ANVIL_NETWORK],
          });
        } catch (addErr: any) {
          setWallet(prev => ({ ...prev, error: 'No se pudo añadir la red Anvil a MetaMask' }));
        }
      }
    }
    // Reconectar tras el cambio de red
    await connect();
  }, [connect]);

  // ─── Desconectar ──────────────────────────────────────────────
  const disconnect = useCallback(() => {
    setWallet({ status: 'disconnected', address: null, chainId: null, balance: null, error: null });
  }, []);

  // ─── Obtener signer para firmar txs ──────────────────────────
  const getSigner = useCallback(async (): Promise<ethers.Signer> => {
    const provider = getProvider();
    if (!provider) throw new Error('MetaMask no disponible');
    return provider.getSigner();
  }, []);

  // ─── Instancia del contrato con signer ───────────────────────
  const getContract = useCallback(async (): Promise<ethers.Contract> => {
    const signer = await getSigner();
    return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  }, [getSigner]);

  // ─── Listeners de MetaMask ────────────────────────────────────
  useEffect(() => {
    if (!window.ethereum) return;

    const onAccountsChanged = (accounts: string[]) => {
      if (!accounts.length) {
        disconnect();
      } else {
        const address = accounts[0].toLowerCase();
        setWallet(prev => ({ ...prev, address }));
        refreshBalance(address);
      }
    };

    const onChainChanged = () => {
      // MetaMask recomienda recargar al cambiar de red
      window.location.reload();
    };

    window.ethereum.on('accountsChanged', onAccountsChanged);
    window.ethereum.on('chainChanged', onChainChanged);

    // Comprobar si ya había una sesión activa (sin pedir permiso)
    window.ethereum.request({ method: 'eth_accounts' })
      .then((accounts: string[]) => {
        if (accounts.length) {
          connect();
        }
      })
      .catch(() => {});

    return () => {
      window.ethereum?.removeListener('accountsChanged', onAccountsChanged);
      window.ethereum?.removeListener('chainChanged', onChainChanged);
    };
  }, [connect, disconnect, refreshBalance]);

  // Refrescar balance cada 30s cuando está conectado
  useEffect(() => {
    if (wallet.status !== 'connected' || !wallet.address) return;
    const t = setInterval(() => refreshBalance(wallet.address!), 30_000);
    return () => clearInterval(t);
  }, [wallet.status, wallet.address, refreshBalance]);

  return { wallet, connect, disconnect, switchToAnvil, getSigner, getContract };
}
