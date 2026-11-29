# web
Frontend do projeto BSR8-SP

Os limites dos distritos no mapa geral são dados da Prefeitura de São Paulo,
disponibilizados em GeoJSON por [sp-map-geo](https://github.com/dankkom/sp-map-geo/tree/master/sp_capital_distritos).
O mapa usa os pontos de paradas retornados por `/statistics/map` e conta cada
avaliação uma vez por distrito ao calcular as médias.
Ao ampliar o mapa, os distritos são divididos em áreas menores, que mostram a
média das avaliações em cada área; a divisão fica mais detalhada a cada dois
níveis de zoom, até o nível 17. Áreas sem avaliações aparecem em cinza.

Para usar um backend diferente do padrão, configure `VITE_API_URL` com a URL
do servidor antes de iniciar o Vite. Defina `VITE_API_URL` como vazio para usar
o proxy de desenvolvimento configurado em `vite.config.js`.

## Testes

Execute `npm test` para verificar os cálculos de estatísticas e os componentes
de mapas. Os testes de componentes simulam Leaflet e as respostas de rede;
eles não verificam a renderização real das peças do mapa no navegador.
