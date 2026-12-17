import csv, io, json, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
D=dt.date
sheets = {
 "Opcoes": (["id","nome","descricao","comodidades","fotos","diaria","hospedes_inclusos","maximo_hospedes","ativo"], [
  ["quarto","Quarto","Quarto com cama de casal para até 2 pessoas. Você usa a sala, a cozinha, um banheiro privativo e todo o condomínio. A suíte fica com os anfitriões.","Wi-Fi; Ar-condicionado; Cama de casal; Roupa de cama e banho; Banheiro privativo; Cozinha com eletrodomésticos e utensílios; Acesso ao condomínio","",185,2,2,"SIM"],
  ["casa","Casa toda","O apartamento só para você, exceto a suíte: quarto com cama de casal, sala com rede e sofá, cozinha e banheiro. Até 4 pessoas.","Wi-Fi; Ar-condicionado; Cama de casal; Rede e sofá na sala; Roupa de cama e banho; Cozinha completa; Garagem inclusa; Acesso ao condomínio","",320,4,4,"SIM"],
 ]),
 "Eventos": (["opcao","evento","inicio","fim","diaria"], [
  ["quarto","Natal",D(2026,12,23),D(2026,12,26),250],
  ["casa","Natal",D(2026,12,23),D(2026,12,26),450],
  ["quarto","Réveillon",D(2026,12,29),D(2027,1,2),300],
  ["casa","Réveillon",D(2026,12,29),D(2027,1,2),550],
  ["quarto","Carnaval",D(2027,2,5),D(2027,2,9),280],
  ["casa","Carnaval",D(2027,2,5),D(2027,2,9),500],
 ]),
 "Extras": (["id","nome","preco","cobranca","opcoes","ativo"], [
  ["garagem","Vaga de garagem",50,"por diária","quarto","SIM"],
 ]),
 "Config": (["chave","valor","explicacao"], [
  ["nome_negocio","Ana Luiza Temporada","Nome que aparece no topo do site"],
  ["whatsapp","5585996556532","55 + DDD + número, só dígitos"],
  ["titulo","Seu cantinho no centro de Fortaleza, perto da Beira-Mar","Frase principal do topo"],
  ["subtitulo","Alugue um quarto ou o apartamento todo. Escolha as datas, veja o valor na hora e envie o pedido pelo WhatsApp.","Texto abaixo da frase principal"],
  ["checkin","14h","Horário a partir do qual o hóspede pode entrar"],
  ["checkout","12h","Horário limite de saída"],
  ["minimo_fim_de_semana",2,"Mínimo de diárias quando a estadia inclui a noite de sexta ou de sábado"],
  ["minimo_semana",1,"Mínimo de diárias nos outros dias"],
  ["taxa_pessoa_extra",100,"Valor por pessoa acima de hospedes_inclusos (aba Opcoes)"],
  ["taxa_pessoa_extra_cobranca","por diária","por diária ou por estadia"],
  ["limite_diarias_site",30,"Acima disso o site não calcula: o valor é combinado no WhatsApp"],
  ["localizacao","Centro de Fortaleza, perto da Beira-Mar","Texto curto sobre a localização, mostrado no rodapé"],
  ["mapa_link","","Link do Google Maps (abra o Maps, toque em Compartilhar e copie). Vazio = não mostra"],
  ["destaques","Sem taxa de limpeza; Aceita crianças e bebês; Chegada a qualquer hora","Itens separados por ponto e vírgula, mostrados no topo"],
 ]),
 "Textos": (["secao","titulo","texto"], [
  ["regras","Sem pets","Não aceitamos animais de estimação."],
  ["regras","Proibido fumar","Não é permitido fumar no apartamento."],
  ["regras","Pessoa extra","Se chegar alguém além das pessoas combinadas, é cobrada uma taxa por pessoa."],
  ["regras","Visitas","Visitas são bem-vindas na área externa do condomínio, perto da portaria."],
  ["regras","Silêncio","Barulho só até as 20h."],
  ["regras","Chegada livre","Pode sair e voltar a qualquer hora."],
  ["regras","Crianças","Crianças e bebês são bem-vindos."],
  ["quarto","Áreas liberadas","Sala, cozinha, banheiro privativo e todo o condomínio. A suíte é dos anfitriões e não faz parte do aluguel."],
  ["quarto","Cozinha","Pode usar eletrodomésticos, panelas, pratos, talheres e copos. Os mantimentos dos armários não estão incluídos."],
  ["cancelamento","Reembolso integral em até 7 dias","Você pode cancelar em até 7 dias depois de fazer a reserva e recebe todo o valor de volta, como prevê o Código de Defesa do Consumidor."],
  ["faq","A reserva já fica confirmada ao enviar o pedido?","Não. O pedido vai para o nosso WhatsApp, conferimos a disponibilidade e respondemos para confirmar."],
  ["faq","Tem taxa de limpeza?","Não. A limpeza já está incluída no valor da diária."],
  ["faq","Como funciona o fim de semana?","Estadias que incluem a noite de sexta ou de sábado têm mínimo de 2 diárias, por exemplo, entrando na sexta e saindo no domingo. Nos outros dias, pode ser só 1 diária."],
  ["faq","Como conto as diárias?","Cada noite é uma diária. O dia da saída não conta: de 10 a 13 são 3 diárias."],
  ["faq","E estadias longas?","Acima de 30 diárias, o valor é combinado direto com a gente pelo WhatsApp."],
 ]),
}
def disp(v, h):
    if isinstance(v, D): return v.strftime("%d/%m/%Y")
    return str(v)
# demo js (CSV text, same shape as Google's published CSV)
demo={}
for name,(head,rows) in sheets.items():
    s=io.StringIO(); w=csv.writer(s, lineterminator="\n"); w.writerow(head)
    for r in rows: w.writerow([disp(v,h) for v,h in zip(r,head)])
    demo[name]=s.getvalue()
open("site/dados-exemplo.js","w").write(
 "// Dados de exemplo, gerados a partir do modelo da planilha. Usados só enquanto config.js não tiver os links da planilha.\nwindow.DADOS_EXEMPLO = "+json.dumps(demo,ensure_ascii=False,indent=1)+";\n")
# xlsx
wb=Workbook(); ws=wb.active; ws.title="Leia-me"
petro=PatternFill("solid",fgColor="0E4D5C"); areia=PatternFill("solid",fgColor="F4EBDD")
guide=[
 "Planilha do site Ana Luiza Temporada",
 "",
 "Como usar",
 "1. No Google Drive: Novo > Upload de arquivo, envie este arquivo e abra com o Google Planilhas (ou Arquivo > Importar).",
 "2. Edite as abas Opcoes, Eventos, Extras, Config e Textos. Não mude os nomes das abas nem da primeira linha (cabeçalhos).",
 "3. Arquivo > Compartilhar > Publicar na web. Para cada aba (menos esta), escolha a aba e o formato CSV, e copie o link.",
 "4. Cole os 5 links no arquivo config.js do site. Feito isso, qualquer mudança aqui aparece no site em alguns minutos.",
 "",
 "O que vai em cada aba",
 "Opcoes: o quarto e a casa toda. diaria é o preço padrão por noite. ativo = SIM mostra no site; NÃO esconde.",
 "   hospedes_inclusos: quantas pessoas a diária já cobre. Acima disso, cobra a taxa_pessoa_extra (aba Config), até maximo_hospedes.",
 "   fotos: links das fotos separados por ponto e vírgula (pode ficar vazio por enquanto). comodidades: separadas por ponto e vírgula.",
 "Eventos: preço especial por noite em datas como Natal e Carnaval. inicio e fim são a primeira e a última NOITE com esse preço.",
 "   Crie uma linha por opção (quarto e casa). As noites fora dos eventos usam a diária padrão.",
 "Extras: itens opcionais, como a garagem. cobranca: por diária ou por estadia. opcoes: quarto, casa, ou os dois separados por vírgula.",
 "Config: WhatsApp, textos do topo, horários e regras de mínimo de diárias.",
 "Textos: regras da casa, uso no modo quarto, cancelamento e perguntas frequentes. secao: regras, quarto, cancelamento ou faq.",
 "",
 "Atenção",
 "Tudo o que for publicado fica visível para qualquer pessoa. Não coloque aqui dados de hóspedes, senhas de porta, custos ou anotações internas.",
 "Os preços e eventos atuais são EXEMPLOS fictícios. Troque pelos valores reais antes de divulgar o site.",
]
for i,t in enumerate(guide,1):
    c=ws.cell(i,1,t)
    if i==1: c.font=Font(bold=True,size=16,color="0E4D5C")
    elif t in ("Como usar","O que vai em cada aba","Atenção"): c.font=Font(bold=True,size=12,color="E76F51")
ws.column_dimensions["A"].width=130
widths={"descricao":60,"comodidades":60,"texto":80,"titulo":40,"valor":60,"explicacao":60,"fotos":30,"evento":18,"nome":20}
for name,(head,rows) in sheets.items():
    s=wb.create_sheet(name); s.append(head)
    for c in s[1]: c.font=Font(bold=True,color="FFFFFF"); c.fill=petro
    for r in rows: s.append(r)
    s.freeze_panes="A2"
    for j,h in enumerate(head,1):
        col=s.cell(1,j).column_letter
        s.column_dimensions[col].width=widths.get(h,16)
        for row in s.iter_rows(min_row=2,min_col=j,max_col=j):
            for c in row:
                if h in("inicio","fim"): c.number_format="DD/MM/YYYY"
                if h in("diaria","preco"): c.number_format='"R$" #,##0.00'
                if h in ("descricao","comodidades","texto","valor","explicacao"): c.alignment=Alignment(wrap_text=True,vertical="top")
    if "ativo" in head:
        col=s.cell(1,head.index("ativo")+1).column_letter
        dv=DataValidation(type="list",formula1='"SIM,NÃO"'); s.add_data_validation(dv); dv.add(f"{col}2:{col}200")
    if "opcao" in head:
        dv=DataValidation(type="list",formula1='"quarto,casa"'); s.add_data_validation(dv); dv.add("A2:A500")
    if "cobranca" in head:
        col=s.cell(1,head.index("cobranca")+1).column_letter
        dv=DataValidation(type="list",formula1='"por diária,por estadia"'); s.add_data_validation(dv); dv.add(f"{col}2:{col}200")
    if name=="Textos":
        dv=DataValidation(type="list",formula1='"regras,quarto,cancelamento,faq"'); s.add_data_validation(dv); dv.add("A2:A500")
wb.save("planilha-modelo-temporada.xlsx")
print("ok")
