};

  if (loading) {
    return (
      <div className="wd-root" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <GlobalStyle />
        <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Carregando CRM Windoor...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="wd-root">
        <GlobalStyle />
        <LoginScreen onAuthenticated={setCurrentUser} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="wd-root" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <GlobalStyle />
        <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 28, maxWidth: 460, textAlign: "center" }}>
          <AlertTriangle size={26} color="var(--danger)" style={{ marginBottom: 10 }} />
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Não foi possível carregar os dados</div>
          <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginBottom: 16 }}>{loadError}</div>
          <Button onClick={() => { setLoading(true); loadAllData().finally(() => setLoading(false)); }}>Tentar novamente</Button>
        </div>
      </div>
    );
  }

  const titles = {
    dashboard: ["Dashboard", `Olá, ${currentUser.name.split(" ")[0]} — aqui está seu resumo do dia`],
    pipeline: ["CRM / Pipeline", "Arraste os cartões entre as etapas do funil"],
    agenda: ["Minha Agenda", "Quem você precisa contatar hoje"],
    clientes: ["Clientes", "Todos os leads e clientes cadastrados"],
    parceiros: ["Parceiros", "Arquitetos, engenheiros, construtoras e incorporadoras"],
    orcamentos: ["Orçamentos", "Todos os orçamentos enviados"],
    vendas: ["Vendas", "Histórico de vendas fechadas"],
    relatorios: ["Relatórios", "Desempenho comercial e perdas"],
    equipe: ["Equipe", "Desempenho individual dos vendedores"],
    usuarios: ["Usuários", "Cadastro de login, cargos e permissões de acesso"],
    excluidos: ["Excluídos", "Registros excluídos — restaure ou remova definitivamente"],
    configuracoes: ["Configurações", "Metas e parâmetros do sistema"],
  };
  const [title, subtitle] = titles[view] || ["Windoor CRM", ""];

  return (
    <div className="wd-root" style={{ display: "flex" }}>
      <GlobalStyle />
      <Sidebar user={currentUser} view={view} setView={setView} collapsed={collapsed} setCollapsed={setCollapsed} onLogout={handleLogout} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Topbar title={title} subtitle={subtitle} search={search} setSearch={setSearch} notifications={notifications} />
        <div style={{ padding: 24, flex: 1 }}>
          {view === "dashboard" && (currentUser.role === "vendedor"
            ? <DashboardVendor db={visibleDb} currentUser={currentUser} openOpp={openOpp} />
            : <DashboardManager db={visibleDb} openOpp={openOpp} />)}
          {view === "pipeline" && <PipelineView db={visibleDb} setDb={setDb} currentUser={currentUser} search={search} openOpp={openOpp} requestStageChange={requestStageChange} />}
          {view === "agenda" && <AgendaView db={visibleDb} currentUser={currentUser} search={search} />}
          {view === "clientes" && <ClientesView db={visibleDb} currentUser={currentUser} search={search} openOpp={openOpp} />}
          {view === "parceiros" && <ParceirosView db={visibleDb} setDb={setDb} currentUser={currentUser} />}
          {view === "orcamentos" && <OrcamentosView db={visibleDb} currentUser={currentUser} openOpp={openOpp} />}
          {view === "vendas" && <VendasView db={visibleDb} currentUser={currentUser} openOpp={openOpp} />}
          {view === "relatorios" && <RelatoriosView db={visibleDb} />}
          {view === "equipe" && <EquipeView db={visibleDb} />}
          {view === "usuarios" && (hasPermission(currentUser, "manage_users")
            ? <UsersView db={db} setDb={setDb} currentUser={currentUser} />
            : <AccessDenied />)}
          {view === "excluidos" && (hasPermission(currentUser, "delete_records")
            ? <ExcluidosView db={db} setDb={setDb} currentUser={currentUser} />
            : <AccessDenied />)}
          {view === "configuracoes" && (hasPermission(currentUser, "manage_settings")
            ? <ConfiguracoesView db={db} setDb={setDb} />
            : <AccessDenied />)}
        </div>
      </div>

      {activeOpp && (
        <OpportunityModal opp={activeOpp} db={db} setDb={setDb} currentUser={currentUser} onClose={() => setActiveOpp(null)} requestStageChange={requestStageChange} />
      )}

      {pendingStage && pendingStage.target === "venda_fechada" && (
        <SaleModal opp={pendingStage.opp} onClose={() => setPendingStage(null)} onConfirm={confirmSale} />
      )}
      {pendingStage && pendingStage.target === "lead_perdido" && (
        <LossModal opp={pendingStage.opp} onClose={() => setPendingStage(null)} onConfirm={confirmLoss} />
      )}
    </div>
  );
}
