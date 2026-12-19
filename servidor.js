const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}

function carregarAlunos() {
    const texto = fs.readFileSync(
        __dirname + "/../dados/estudantes.json", "utf-8"
    );
    return JSON.parse(texto);
}

function autenticar(codigo, senha) {
    const alunos = carregarAlunos();

    for (let i = 0; i < alunos.length; i++) {
        const aluno = alunos[i];

        if (aluno.codigo === codigo && aluno.senha === senha) {
            return aluno;
        }
    }

    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(aluno) {
    let linhas = "";
    let totalSeries = 0;
    const treinos = aluno.treinos;

    for (let i = 0; i < treinos.length; i++) {
        const treino = treinos[i];

        for (let j = 0; j < treino.exercicios.length; j++) {
            const exercicio = treino.exercicios[j];
            totalSeries += exercicio.series;

            linhas += `
                <tr>
                    <td>${escaparHTML(treino.nome)}</td>
                    <td>${escaparHTML(exercicio.nome)}</td>
                    <td>${exercicio.series}</td>
                    <td>${exercicio.repeticoes}</td>
                </tr>`;
        }
    }

    let html = fs.readFileSync(
        __dirname + "/../paginas/portal.html", "utf-8"
    );

    html = html.replace("{{NOME}}", () => escaparHTML(aluno.nome));
    html = html.replace("{{OBJETIVO}}", () => escaparHTML(aluno.objetivo));
    html = html.replace("{{TOTAL_TREINOS}}", treinos.length);
    html = html.replace("{{TOTAL_EXERCICIOS}}",
        treinos.reduce((total, treino) => total + treino.exercicios.length, 0));
    html = html.replace("{{TOTAL_SERIES}}", totalSeries);
    html = html.replace("{{EXERCICIOS}}", () => linhas);

    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");

    requisicao.on("data", function (parte) {
        dados += parte;
    });

    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const codigo = formulario.get("codigo");
            const senha = formulario.get("senha");
            const aluno = autenticar(codigo, senha);

            resposta.setHeader("Cache-Control", "no-store");

            if (aluno === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "../paginas/erro.html",
                    "text/html; charset=utf-8", 401);
            } else {
                console.log("Acesso autorizado: " + aluno.codigo);
                const html = gerarPortal(aluno);
                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });
                resposta.end(html);
            }
        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, {
                "Content-Type": "text/plain; charset=utf-8"
            });
            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    if (requisicao.method === "GET") {
        if (requisicao.url === "/" || requisicao.url === "/index.html") {
            enviarArquivo(resposta, "index.html", "text/html; charset=utf-8");
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8");
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8");
            return;
        }
    } else if (requisicao.method === "POST" && requisicao.url === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }

    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1");
console.log("Servidor iniciado em http://localhost:3000");
