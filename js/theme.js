
const currentPage = window.location.pathname;

const navLinks = document.querySelectorAll("header > nav > a");

navLinks.forEach(link => {
    if (new URL(link.href).pathname === currentPage) {
        link.classList.add('active');
    }
});
