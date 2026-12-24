import styled from "styled-components";

const Container = styled.div`
  padding: 2rem;
  background: var(--color-bg-surface, var(--m-bg, #fff));
  color: var(--color-text-main, var(--m-label));
  border-radius: 1rem;
  box-shadow: var(--shadow-sm);
  text-align: center;
`;

const Title = styled.h1`
  font-size: 1.5rem;
  font-weight: 650;
  margin-bottom: 1rem;
`;

function InvestmentDashboard() {
  return (
    <Container>
      <Title>Інвестиції</Title>
      <p>Розділ ще готується: тут будуть акції, облігації та криптовалюта.</p>
    </Container>
  );
}

export default InvestmentDashboard;
