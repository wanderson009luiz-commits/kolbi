// As 20 frases do teste de voz. Cada termo é uma lista de jeitos aceitos de escrever o que foi dito.

/** @type {{id:string, texto:string, termos:string[][]}[]} */
export const FRASES = [
  { id: 'f01', texto: 'Kolbi, C 200, 2022', termos: [['C 200', 'cê 200'], ['2022', 'dois mil e vinte e dois']] },
  { id: 'f02', texto: 'Agora GLA 200, 2021', termos: [['GLA 200'], ['2021', 'dois mil e vinte e um']] },
  { id: 'f03', texto: 'Novo carro: GLC 300, 2023', termos: [['novo carro'], ['GLC 300'], ['2023', 'dois mil e vinte e três']] },
  { id: 'f04', texto: 'Quanto de óleo leva esse motor?', termos: [['óleo'], ['motor']] },
  { id: 'f05', texto: 'Qual a pressão dos pneus?', termos: [['pressão'], ['pneus']] },
  { id: 'f06', texto: 'Qual a norma do óleo?', termos: [['norma'], ['óleo']] },
  { id: 'f07', texto: 'Esse é o motor M 254?', termos: [['M 254', 'eme 254', 'em 254']] },
  { id: 'f08', texto: 'Classe A 200, 2020', termos: [['A 200'], ['2020', 'dois mil e vinte']] },
  { id: 'f09', texto: 'Tirei o AKT', termos: [['AKT', 'acate', 'acatê']] },
  { id: 'f10', texto: 'Teste de entrada feito', termos: [['teste de entrada'], ['feito']] },
  { id: 'f11', texto: 'Iniciar no WorkShop', termos: [['WorkShop']] },
  { id: 'f12', texto: 'Próximo passo', termos: [['próximo'], ['passo']] },
  { id: 'f13', texto: 'Feito', termos: [['feito']] },
  { id: 'f14', texto: 'Falha P0087, pressão do rail baixa', termos: [['P0087', 'pê zero zero oito sete'], ['rail', 'reil'], ['baixa']] },
  { id: 'f15', texto: 'Falha de EVAP, código P0455', termos: [['EVAP', 'evapi'], ['P0455', 'pê zero quatro cinco cinco']] },
  { id: 'f16', texto: 'Aviso de bateria no painel', termos: [['bateria'], ['painel']] },
  { id: 'f17', texto: 'A pressão de baixa deu 5,2 bar', termos: [['pressão de baixa'], ['5,2', 'cinco vírgula dois', '5 vírgula 2'], ['bar']] },
  { id: 'f18', texto: 'A proveta deu 65 mililitros', termos: [['proveta'], ['65', 'sessenta e cinco'], ['mililitros', 'ml']] },
  { id: 'f19', texto: 'Teste de saída feito', termos: [['teste de saída'], ['feito']] },
  { id: 'f20', texto: 'Kolbi, qual foi a causa no último caso?', termos: [['causa'], ['último caso']] },
];
