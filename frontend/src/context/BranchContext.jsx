import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const BranchContext = createContext(null);

export function BranchProvider({ children }) {
  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');

  useEffect(() => {
    api('/branches')
      .then((res) => setBranches(res.branches || []))
      .catch(() => {});
  }, []);

  const selectedBranch = branches.find((b) => b.id === selectedBranchId) || null;

  return (
    <BranchContext.Provider
      value={{ branches, selectedBranchId, selectedBranch, setSelectedBranchId }}
    >
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch() {
  return useContext(BranchContext);
}

