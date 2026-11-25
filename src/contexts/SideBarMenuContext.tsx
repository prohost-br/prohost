import { createContext, useState } from 'react';

export const SideBarContext = createContext({} as any);

export const SideBarProvider = ({ children }: { children: React.JSX.Element }) => {
    const [active, setActive] = useState<boolean>(true)
    const [statusData, setStatusData] = useState<{
        pagamento: string,
        qtd_acomodacao: number,
        status: string,
        trial_end: string,
        ciclo?: string
    } | null>(null)
    const [dataToken, setDataToken] = useState<{
        id: number,
        idUsu: number,
        nome: string,
        create_date?: string,
        is_admin?: boolean,
        acomodacoes?: string[]
    } | null>(null)

    return (
        <SideBarContext.Provider value={{
            active, setActive,
            dataToken, setDataToken,
            statusData, setStatusData
        }}>
            {children}
        </SideBarContext.Provider>
    )
}