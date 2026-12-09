export const categoryRoutes={todos:'/produtos/',parafusos:'/categorias/parafusos-e-fixacao/',eletricas:'/categorias/ferramentas-eletricas/',manuais:'/categorias/ferramentas-manuais/',acessorios:'/categorias/brocas-e-acessorios/',ofertas:'/ofertas/'};
export const categories=[{id:'parafusos',name:'Parafusos e fixação',icon:'screw',description:'A firmeza do seu projeto começa nos detalhes.'},{id:'eletricas',name:'Ferramentas elétricas',icon:'drill',description:'Potência para transformar suas ideias em trabalho bem-feito.'},{id:'manuais',name:'Ferramentas manuais',icon:'wrench',description:'As peças essenciais de uma bancada bem equipada.'},{id:'acessorios',name:'Brocas e acessórios',icon:'bits',description:'Os complementos certos para ir mais longe.'}];
export const productUrl=id=>'/produto/'+encodeURIComponent(id)+'/';
export const contactUrl=id=>id?'/atendimento/?produto='+encodeURIComponent(id):'/atendimento/';

export const categoryUrl=id=>Object.hasOwn(categoryRoutes,id)?categoryRoutes[id]:'/categorias/'+encodeURIComponent(id)+'/';
